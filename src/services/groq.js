import { PROVIDERS } from '../utils/constants';
import { ErrorKind } from '../utils/errors';
import { openAICompatibleChat } from './openaiCompatible';
import {
  ProviderError,
  errorFromResponse,
  malformedResponseError,
  normalizeFetchError,
} from './providerUtils';

export const GROQ_API_BASE = 'https://api.groq.com/openai/v1';
export const GROQ_CHAT_URL = `${GROQ_API_BASE}/chat/completions`;
export const GROQ_MODELS_URL = `${GROQ_API_BASE}/models`;
export const GROQ_DEFAULT_MODEL = PROVIDERS.groq.defaultModel;

function authHeaders(apiKey) {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
  };
}

/**
 * Stream a chat completion from Groq using its OpenAI-compatible endpoint.
 */
export async function streamChat({
  messages,
  systemPrompt,
  model = GROQ_DEFAULT_MODEL,
  apiKey,
  signal,
  onToken,
  stream = true,
  temperature,
  maxTokens,
}) {
  if (!apiKey) {
    throw new ProviderError('A Groq API key is required.', {
      provider: 'groq',
      model,
      kind: ErrorKind.CONFIG,
      retryable: false,
    });
  }
  return openAICompatibleChat({
    url: GROQ_CHAT_URL,
    headers: authHeaders(apiKey),
    provider: 'groq',
    model,
    messages,
    systemPrompt,
    temperature,
    maxTokens,
    stream,
    signal,
    onToken,
  });
}

/**
 * Validate a Groq key and check that the selected model is available.
 */
export async function testConnection({ apiKey, model = GROQ_DEFAULT_MODEL, signal } = {}) {
  if (!apiKey) {
    throw new ProviderError('Enter a Groq API key first.', {
      provider: 'groq',
      model,
      kind: ErrorKind.CONFIG,
      retryable: false,
    });
  }
  const started = Date.now();
  let response;
  try {
    response = await fetch(GROQ_MODELS_URL, {
      method: 'GET',
      headers: { Authorization: `Bearer ${apiKey}` },
      signal,
    });
  } catch (error) {
    throw normalizeFetchError(error, { provider: 'groq', model, signal });
  }
  if (!response.ok) {
    throw await errorFromResponse(response, { provider: 'groq', model });
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw malformedResponseError({
      provider: 'groq',
      model,
      message: 'Groq returned a malformed model list.',
    });
  }
  const available = Array.isArray(data?.data) ? data.data.map((item) => item?.id).filter(Boolean) : [];
  if (available.length && !available.includes(model)) {
    throw new ProviderError(
      `The key works, but the model “${model}” is not available on this Groq account. Pick another model in Settings.`,
      { provider: 'groq', model, kind: ErrorKind.INVALID_REQUEST, retryable: false },
    );
  }
  return {
    ok: true,
    message: `Connected to Groq. ${model} is available.`,
    latencyMs: Date.now() - started,
    model,
  };
}
