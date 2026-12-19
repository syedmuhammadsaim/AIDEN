import { ErrorKind } from '../utils/errors';
import {
  ProviderError,
  createStreamPayloadError,
  errorFromResponse,
  malformedResponseError,
  normalizeFetchError,
} from './providerUtils';
import { readSSE } from './sse';

function extractTextValue(value) {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.map(extractTextValue).join('');
  if (value && typeof value === 'object') {
    if (typeof value.text === 'string') return value.text;
    if (typeof value.content === 'string') return value.content;
    if (typeof value.value === 'string') return value.value;
    if (Array.isArray(value.content)) return value.content.map(extractTextValue).join('');
    if (Array.isArray(value.parts)) return value.parts.map(extractTextValue).join('');
  }
  return '';
}

function extractContent(content) {
  return extractTextValue(content);
}

function buildChatMessages(messages, systemPrompt) {
  const result = [];
  if (typeof systemPrompt === 'string' && systemPrompt.trim()) {
    result.push({ role: 'system', content: systemPrompt });
  }
  if (Array.isArray(messages)) {
    for (const message of messages) {
      if (!message || (message.role !== 'user' && message.role !== 'assistant')) continue;
      if (typeof message.content !== 'string' || !message.content.trim()) continue;
      result.push({ role: message.role, content: message.content });
    }
  }
  return result;
}

/**
 * Shared OpenAI-compatible Chat Completions client used by Groq and
 * OpenRouter. Supports streaming (SSE) and non-streaming responses.
 */
export async function openAICompatibleChat({
  url,
  headers,
  provider,
  model,
  messages,
  systemPrompt,
  temperature,
  maxTokens,
  stream = true,
  signal,
  onToken,
}) {
  const body = {
    model,
    messages: buildChatMessages(messages, systemPrompt),
    stream: Boolean(stream),
  };
  if (typeof temperature === 'number' && Number.isFinite(temperature)) {
    body.temperature = Math.min(2, Math.max(0, temperature));
  }
  if (typeof maxTokens === 'number' && Number.isFinite(maxTokens) && maxTokens > 0) {
    body.max_tokens = Math.round(maxTokens);
  }

  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal,
    });
  } catch (error) {
    throw normalizeFetchError(error, { provider, model, signal });
  }

  if (!response.ok) {
    throw await errorFromResponse(response, { provider, model });
  }

  let full = '';
  let servedModel = model;
  let finishReason = null;
  let usage = null;

  const applyMeta = (payload) => {
    if (!payload || typeof payload !== 'object') return;
    if (typeof payload.model === 'string' && payload.model) servedModel = payload.model;
    if (payload.usage && typeof payload.usage === 'object') usage = payload.usage;
  };

  const assertNoPayloadError = (payload) => {
    if (payload && typeof payload === 'object' && payload.error) {
      throw createStreamPayloadError({ provider, model, error: payload.error });
    }
  };

  const consumeNonStreaming = (payload) => {
    assertNoPayloadError(payload);
    applyMeta(payload);
    const choice = Array.isArray(payload?.choices) ? payload.choices[0] : null;
    if (!choice) return;
    finishReason = choice.finish_reason ?? null;
    const content = extractContent(choice.message?.content);
    if (content) {
      full = content;
      onToken?.(content, full);
    }
  };

  const finalize = () => {
    if (finishReason === 'error') {
      throw new ProviderError('The provider stopped the response because of an upstream error.', {
        provider,
        model: servedModel,
        kind: ErrorKind.BAD_RESPONSE,
        retryable: true,
        partial: Boolean(full.trim()),
      });
    }
    if (!full.trim()) {
      if (finishReason === 'content_filter' || finishReason === 'refusal') {
        throw new ProviderError('The provider blocked this response because of its content policy.', {
          provider,
          model: servedModel,
          kind: ErrorKind.BLOCKED,
          retryable: false,
        });
      }
      throw new ProviderError('The model returned an empty response.', {
        provider,
        model: servedModel,
        kind: ErrorKind.EMPTY,
        retryable: true,
      });
    }
    return { text: full, model: servedModel, usage, finishReason };
  };

  // If a provider answers a streaming request with plain JSON, handle it
  // instead of waiting for SSE events that will never come.
  const contentType = (response.headers?.get?.('content-type') || '').toLowerCase();

  try {
    if (stream && contentType.includes('application/json')) {
      let payload;
      try {
        payload = await response.json();
      } catch {
        throw malformedResponseError({ provider, model: servedModel });
      }
      consumeNonStreaming(payload);
      return finalize();
    }

    if (!stream) {
      let payload;
      try {
        payload = await response.json();
      } catch {
        throw malformedResponseError({ provider, model: servedModel });
      }
      consumeNonStreaming(payload);
      return finalize();
    }

    await readSSE(response, {
      signal,
      onData: (data) => {
        if (data === '[DONE]') return;
        let payload;
        try {
          payload = JSON.parse(data);
        } catch {
          throw malformedResponseError({
            provider,
            model: servedModel,
            message: 'The provider returned a malformed stream chunk.',
          });
        }
        assertNoPayloadError(payload);
        applyMeta(payload);
        const choice = Array.isArray(payload?.choices) ? payload.choices[0] : null;
        if (!choice) return;
        if (choice.finish_reason) finishReason = choice.finish_reason;
        const delta = extractContent(choice.delta?.content);
        if (delta) {
          full += delta;
          onToken?.(delta, full);
        }
      },
    });
  } catch (error) {
    const normalized = error instanceof ProviderError ? error : normalizeFetchError(error, { provider, model: servedModel, signal });
    if (full.trim() && normalized.kind !== ErrorKind.ABORTED) normalized.partial = true;
    throw normalized;
  }

  return finalize();
}
