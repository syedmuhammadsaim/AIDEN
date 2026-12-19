import { PROVIDERS } from '../utils/constants';
import { ErrorKind } from '../utils/errors';
import { openAICompatibleChat } from './openaiCompatible';
import {
  ProviderError,
  errorFromResponse,
  malformedResponseError,
  normalizeFetchError,
} from './providerUtils';

export const OPENROUTER_API_BASE = 'https://openrouter.ai/api/v1';
export const OPENROUTER_CHAT_URL = `${OPENROUTER_API_BASE}/chat/completions`;
export const OPENROUTER_KEY_URL = `${OPENROUTER_API_BASE}/key`;
export const OPENROUTER_MODELS_URL = `${OPENROUTER_API_BASE}/models`;
export const OPENROUTER_DEFAULT_MODEL = PROVIDERS.openrouter.defaultModel;

function chatHeaders(apiKey) {
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
    'X-OpenRouter-Title': 'AIDEN',
  };
  // Optional attribution header. Only send a real http(s) origin.
  try {
    const origin = typeof window !== 'undefined' ? window.location?.origin : '';
    if (origin && /^https?:\/\//i.test(origin)) headers['HTTP-Referer'] = origin;
  } catch {
    // Ignore environments without window.location.
  }
  return headers;
}

/**
 * Stream a chat completion from OpenRouter's OpenAI-compatible endpoint.
 */
export async function streamChat({
  messages,
  systemPrompt,
  model = OPENROUTER_DEFAULT_MODEL,
  apiKey,
  signal,
  onToken,
  stream = true,
  temperature,
  maxTokens,
}) {
  if (!apiKey) {
    throw new ProviderError('An OpenRouter API key is required.', {
      provider: 'openrouter',
      model,
      kind: ErrorKind.CONFIG,
      retryable: false,
    });
  }
  return openAICompatibleChat({
    url: OPENROUTER_CHAT_URL,
    headers: chatHeaders(apiKey),
    provider: 'openrouter',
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

async function getJson(url, { apiKey, provider, model, signal }) {
  const headers = apiKey ? { Authorization: `Bearer ${apiKey}` } : {};
  let response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers,
      signal,
    });
  } catch (error) {
    throw normalizeFetchError(error, { provider, model, signal });
  }
  if (!response.ok) {
    throw await errorFromResponse(response, { provider, model });
  }
  try {
    return await response.json();
  } catch {
    throw malformedResponseError({
      provider,
      model,
      message: `${PROVIDERS[provider].label} returned a malformed response.`,
    });
  }
}

/**
 * Validate an OpenRouter key and check that the selected model exists in the
 * public catalog. No generation request is made, so this does not spend credit.
 */
export async function testConnection({ apiKey, model = OPENROUTER_DEFAULT_MODEL, signal } = {}) {
  if (!apiKey) {
    throw new ProviderError('Enter an OpenRouter API key first.', {
      provider: 'openrouter',
      model,
      kind: ErrorKind.CONFIG,
      retryable: false,
    });
  }
  const started = Date.now();
  const keyInfo = await getJson(OPENROUTER_KEY_URL, { apiKey, provider: 'openrouter', model, signal });
  const remaining = keyInfo?.data?.limit_remaining;

  const catalog = await getJson(OPENROUTER_MODELS_URL, { apiKey, provider: 'openrouter', model, signal }).catch(
    async (error) => {
      // The catalog endpoint is public, so retry without an Authorization
      // header if the first attempt failed for an auth-header reason.
      if (error instanceof ProviderError && error.kind === ErrorKind.AUTH) {
        let response;
        try {
          response = await fetch(OPENROUTER_MODELS_URL, { method: 'GET', signal });
        } catch (fetchError) {
          throw normalizeFetchError(fetchError, { provider: 'openrouter', model, signal });
        }
        if (!response.ok) throw await errorFromResponse(response, { provider: 'openrouter', model });
        try {
          return await response.json();
        } catch {
          throw malformedResponseError({
            provider: 'openrouter',
            model,
            message: 'OpenRouter returned a malformed model list.',
          });
        }
      }
      throw error;
    },
  );

  const ids = Array.isArray(catalog?.data) ? catalog.data.map((item) => item?.id).filter(Boolean) : [];
  if (ids.length && !ids.includes(model)) {
    throw new ProviderError(
      `The key is valid, but the model “${model}” was not found in the OpenRouter catalog. Check the model ID in Settings.`,
      { provider: 'openrouter', model, kind: ErrorKind.INVALID_REQUEST, retryable: false },
    );
  }

  const creditNote =
    typeof remaining === 'number' && remaining <= 0
      ? ' The key is valid, but the account has no remaining credits.'
      : '';
  return {
    ok: true,
    message: `Connected to OpenRouter. ${model} is listed.${creditNote}`,
    latencyMs: Date.now() - started,
    model,
  };
}
