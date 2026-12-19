import { ErrorKind } from '../utils/errors';
import { PROVIDERS } from '../utils/constants';
import {
  ProviderError,
  createStreamPayloadError,
  errorFromResponse,
  isFallbackEligible,
  malformedResponseError,
  normalizeFetchError,
} from './providerUtils';
import { readSSE } from './sse';

export const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
export const GEMINI_DEFAULT_MODEL = PROVIDERS.gemini.defaultModel;

const BLOCKED_FINISH_REASONS = new Set([
  'SAFETY',
  'RECITATION',
  'BLOCKLIST',
  'PROHIBITED_CONTENT',
  'SPII',
  'IMAGE_SAFETY',
  'MODEL_ARMOR',
]);

/**
 * Convert AIDEN messages to Gemini `contents`. Gemini calls the assistant role
 * "model" and expects alternating turns, so consecutive same-role messages are
 * merged and any leading model turn is dropped.
 */
export function toGeminiContents(messages) {
  const contents = [];
  if (!Array.isArray(messages)) return contents;

  for (const message of messages) {
    if (!message || typeof message.content !== 'string' || !message.content.trim()) continue;
    if (message.role !== 'user' && message.role !== 'assistant') continue;
    const role = message.role === 'assistant' ? 'model' : 'user';
    const last = contents[contents.length - 1];
    if (last && last.role === role) {
      last.parts.push({ text: message.content });
    } else {
      contents.push({ role, parts: [{ text: message.content }] });
    }
  }

  while (contents.length && contents[0].role === 'model') contents.shift();
  return contents;
}

function extractPartText(part) {
  if (part?.thought === true) return '';
  if (typeof part?.text === 'string') return part.text;
  if (typeof part?.text?.value === 'string') return part.text.value;
  if (typeof part?.content === 'string') return part.content;
  if (Array.isArray(part?.parts)) return part.parts.map(extractPartText).join('');
  return '';
}

function extractTextFromParts(parts) {
  if (!Array.isArray(parts)) return '';
  let text = '';
  for (const part of parts) {
    const value = extractPartText(part);
    if (value) text += value;
  }
  return text;
}

/**
 * Stream a chat completion from the Google Gemini API.
 */
export async function streamChat({
  messages,
  systemPrompt,
  model = GEMINI_DEFAULT_MODEL,
  apiKey,
  signal,
  onToken,
  stream = true,
  temperature,
  maxTokens,
}) {
  if (!apiKey) {
    throw new ProviderError('A Gemini API key is required.', {
      provider: 'gemini',
      model,
      kind: ErrorKind.CONFIG,
      retryable: false,
    });
  }

  const method = stream ? 'streamGenerateContent?alt=sse' : 'generateContent';
  const url = `${GEMINI_API_BASE}/models/${encodeURIComponent(model)}:${method}`;
  const body = { contents: toGeminiContents(messages) };
  if (typeof systemPrompt === 'string' && systemPrompt.trim()) {
    body.systemInstruction = { parts: [{ text: systemPrompt }] };
  }
  const generationConfig = {};
  if (typeof temperature === 'number' && Number.isFinite(temperature)) {
    generationConfig.temperature = Math.min(2, Math.max(0, temperature));
  }
  if (typeof maxTokens === 'number' && Number.isFinite(maxTokens) && maxTokens > 0) {
    generationConfig.maxOutputTokens = Math.round(maxTokens);
  }
  if (Object.keys(generationConfig).length) body.generationConfig = generationConfig;

  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // Header auth keeps the key out of URLs and server access logs.
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(body),
      signal,
    });
  } catch (error) {
    throw normalizeFetchError(error, { provider: 'gemini', model, signal });
  }

  if (!response.ok) {
    throw await errorFromResponse(response, { provider: 'gemini', model });
  }

  let full = '';
  let servedModel = model;
  let usage = null;
  let finishReason = null;
  let blockReason = null;

  const consume = (payload) => {
    if (!payload || typeof payload !== 'object') return;
    if (payload.error) {
      throw createStreamPayloadError({ provider: 'gemini', model: servedModel, error: payload.error });
    }
    if (payload.promptFeedback?.blockReason) blockReason = payload.promptFeedback.blockReason;
    if (typeof payload.modelVersion === 'string' && payload.modelVersion) servedModel = payload.modelVersion;
    if (payload.usageMetadata && typeof payload.usageMetadata === 'object') usage = payload.usageMetadata;

    const candidate = Array.isArray(payload.candidates) ? payload.candidates[0] : null;
    if (!candidate) return;
    if (candidate.finishReason) finishReason = candidate.finishReason;

    const parts = candidate.content?.parts;
    if (!Array.isArray(parts)) return;
    for (const part of parts) {
      const value = extractPartText(part);
      if (!value) continue;
      full += value;
      onToken?.(value, full);
    }
  };

  try {
    if (stream) {
      await readSSE(response, {
        signal,
        onData: (data) => {
          let payload;
          try {
            payload = JSON.parse(data);
          } catch {
            throw malformedResponseError({
              provider: 'gemini',
              model: servedModel,
              message: 'Gemini returned a malformed stream chunk.',
            });
          }
          consume(payload);
        },
      });
    } else {
      let payload;
      try {
        payload = await response.json();
      } catch {
        throw malformedResponseError({
          provider: 'gemini',
          model: servedModel,
          message: 'Gemini returned a malformed response.',
        });
      }
      consume(payload);
    }
  } catch (error) {
    const normalized =
      error instanceof ProviderError
        ? error
        : normalizeFetchError(error, { provider: 'gemini', model: servedModel, signal });
    if (full.trim() && normalized.kind !== ErrorKind.ABORTED) normalized.partial = true;
    throw normalized;
  }

  const blocked = blockReason || (BLOCKED_FINISH_REASONS.has(finishReason) ? finishReason : null);
  if (blocked) {
    throw new ProviderError(`Gemini blocked this response (${blocked}).`, {
      provider: 'gemini',
      model: servedModel,
      kind: ErrorKind.BLOCKED,
      retryable: false,
      partial: Boolean(full.trim()),
    });
  }

  if (!full.trim()) {
    const suffix = finishReason ? ` (finish reason: ${finishReason})` : '';
    throw new ProviderError(`Gemini returned no visible text${suffix}.`, {
      provider: 'gemini',
      model: servedModel,
      kind: ErrorKind.EMPTY,
      retryable: true,
    });
  }

  return { text: full.trimEnd(), model: servedModel, usage, finishReason };
}

/**
 * Validate a Gemini key and selected model without generating content.
 * @returns {Promise<{ ok: true, message: string, latencyMs: number, model: string }>}
 */
export async function testConnection({ apiKey, model = GEMINI_DEFAULT_MODEL, signal } = {}) {
  if (!apiKey) {
    throw new ProviderError('Enter a Gemini API key first.', {
      provider: 'gemini',
      model,
      kind: ErrorKind.CONFIG,
      retryable: false,
    });
  }
  const started = Date.now();
  const url = `${GEMINI_API_BASE}/models/${encodeURIComponent(model)}`;
  let response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: { 'x-goog-api-key': apiKey },
      signal,
    });
  } catch (error) {
    throw normalizeFetchError(error, { provider: 'gemini', model, signal });
  }
  if (!response.ok) {
    throw await errorFromResponse(response, { provider: 'gemini', model });
  }
  let data = null;
  try {
    data = await response.json();
  } catch {
    // A successful status is enough. The model name is optional.
  }
  const displayName = data?.displayName || model;
  return {
    ok: true,
    message: `Connected to Gemini. ${displayName} is available.`,
    latencyMs: Date.now() - started,
    model,
  };
}

export { isFallbackEligible };
