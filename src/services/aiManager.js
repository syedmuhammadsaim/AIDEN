import { PROVIDER_ORDER, PROVIDERS } from '../utils/constants';
import { getEnvApiKey, resolveProviderApiKey } from '../utils/env';
import { loadMemories } from '../utils/storage';
import { ErrorKind } from '../utils/errors';
import { buildSystemPrompt } from '../utils/systemPrompt';
import { streamChat as geminiStreamChat, testConnection as geminiTestConnection } from './gemini';
import { streamChat as groqStreamChat, testConnection as groqTestConnection } from './groq';
import { streamChat as openrouterStreamChat, testConnection as openrouterTestConnection } from './openrouter';
import {
  ProviderError,
  isAbortError,
  normalizeFetchError,
  normalizeProviderError,
} from './providerUtils';

const IMPLEMENTATIONS = {
  gemini: { streamChat: geminiStreamChat, testConnection: geminiTestConnection },
  groq: { streamChat: groqStreamChat, testConnection: groqTestConnection },
  openrouter: { streamChat: openrouterStreamChat, testConnection: openrouterTestConnection },
};

/**
 * Error raised by the AI manager with a user-facing title, explanation and
 * metadata that lets the interface offer the right next action.
 */
export class AssistantError extends Error {
  constructor({
    title,
    message,
    kind = 'unknown',
    provider = null,
    configuration = false,
    canRetry = true,
    attempts = [],
    partial = false,
  }) {
    super(message);
    this.name = 'AssistantError';
    this.title = title;
    this.kind = kind;
    this.provider = provider;
    this.configuration = configuration;
    this.canRetry = canRetry;
    this.attempts = attempts;
    this.partial = partial;
  }
}

/**
 * Build the provider order for one request. The preferred provider goes first.
 * When fallback is enabled, the other providers follow in the fixed order
 * Gemini (primary) -> Groq (backup 1) -> OpenRouter (backup 2).
 */
export function getProviderOrder(settings = {}) {
  const primary = PROVIDER_ORDER.includes(settings.provider) ? settings.provider : PROVIDER_ORDER[0];
  if (settings.fallbackEnabled === false) return [primary];
  return [primary, ...PROVIDER_ORDER.filter((id) => id !== primary)];
}

function safeEmit(callback, event) {
  if (typeof callback !== 'function') return;
  try {
    callback(event);
  } catch {
    // UI callbacks must not break a response.
  }
}

function attemptFromError(error, providerId) {
  return {
    provider: providerId,
    label: PROVIDERS[providerId]?.label || providerId,
    kind: error.kind,
    message: error.message,
    status: error.status ?? null,
    retryable: Boolean(error.retryable),
  };
}

function configurationFailure(error, providerId, attempts, extraNote = '') {
  const provider = PROVIDERS[providerId];
  const note = extraNote ? ` ${extraNote}` : '';
  const attemptsList = [...attempts, attemptFromError(error, providerId)];

  if (error.kind === ErrorKind.AUTH) {
    return new AssistantError({
      title: `${provider.label} could not authenticate`,
      message: `${error.message} AIDEN did not switch providers because this is a configuration problem. Check the API key in Settings, then try again.${note}`,
      kind: ErrorKind.AUTH,
      provider: providerId,
      configuration: true,
      canRetry: true,
      attempts: attemptsList,
      partial: error.partial,
    });
  }

  if (error.kind === ErrorKind.INVALID_REQUEST) {
    return new AssistantError({
      title: `${provider.label} rejected the request`,
      message: `${error.message} AIDEN did not switch providers because this needs a configuration fix. Check the selected model and settings, then try again.${note}`,
      kind: ErrorKind.INVALID_REQUEST,
      provider: providerId,
      configuration: true,
      canRetry: true,
      attempts: attemptsList,
      partial: error.partial,
    });
  }

  if (error.kind === ErrorKind.BLOCKED) {
    return new AssistantError({
      title: `Response blocked by ${provider.label}`,
      message: `${error.message} Try rephrasing your message, or choose another provider in Settings.${note}`,
      kind: ErrorKind.BLOCKED,
      provider: providerId,
      configuration: false,
      canRetry: true,
      attempts: attemptsList,
      partial: error.partial,
    });
  }

  if (error.partial) {
    return new AssistantError({
      title: `${provider.label} response was interrupted`,
      message: `${error.message} The partial response was kept. You can regenerate it.${note}`,
      kind: error.kind,
      provider: providerId,
      configuration: false,
      canRetry: true,
      attempts: attemptsList,
      partial: true,
    });
  }

  return new AssistantError({
    title: `${provider.label} could not answer`,
    message: `${error.message}${note}`,
    kind: error.kind,
    provider: providerId,
    configuration: false,
    canRetry: true,
    attempts: attemptsList,
  });
}

/**
 * Generate an assistant response with automatic provider fallback.
 *
 * - Temporary outages, rate limits, quota limits, network errors, empty
 *   responses and malformed streams fall back to the next configured provider.
 * - Authentication and invalid-request errors never fall back. They are
 *   returned as configuration errors with a clear explanation.
 * - If any text has already streamed to the user, AIDEN keeps that text and
 *   does not switch provider, so the answer is never stitched together from
 *   two different models.
 * - The full normalized conversation history is sent every time, so context is
 *   preserved when the provider changes.
 *
 * @param {object} params
 * @param {{role: 'user'|'assistant', content: string}[]} params.messages
 * @param {object} params.settings
 * @param {AbortSignal} [params.signal]
 * @param {(delta: string, fullText: string, meta: {provider: string, model: string}) => void} [params.onToken]
 * @param {(event: object) => void} [params.onEvent]
 */
export async function generateResponse({ messages, settings, signal, onToken, onEvent }) {
  const order = getProviderOrder(settings);
  const systemPrompt = buildSystemPrompt(settings.customSystemPrompt, settings.verbosity, settings.companion, loadMemories());
  const attempts = [];
  let sawConfiguredProvider = false;

  for (let index = 0; index < order.length; index += 1) {
    const providerId = order[index];
    const provider = PROVIDERS[providerId];
    const apiKey = resolveProviderApiKey(settings, providerId);
    const model = settings.models?.[providerId]?.trim() || provider.defaultModel;

    if (!apiKey) {
      attempts.push({
        provider: providerId,
        label: provider.label,
        kind: ErrorKind.CONFIG,
        message: `No ${provider.shortName} API key is saved.`,
        status: null,
        retryable: false,
      });
      const nextConfigured = order
        .slice(index + 1)
        .find((id) => resolveProviderApiKey(settings, id));
      if (nextConfigured) {
        safeEmit(onEvent, {
          type: 'fallback',
          from: providerId,
          to: nextConfigured,
          error: {
            kind: ErrorKind.CONFIG,
            message: `No ${provider.shortName} API key is saved.`,
            status: null,
          },
        });
      }
      continue;
    }

    sawConfiguredProvider = true;
    let started = false;
    try {
      const result = await IMPLEMENTATIONS[providerId].streamChat({
        messages,
        systemPrompt,
        model,
        apiKey,
        signal,
        stream: settings.stream !== false,
        temperature: settings.temperature,
        maxTokens:
          settings.verbosity === 'concise' ? 700 : settings.verbosity === 'detailed' ? 2000 : 1200,
        onToken: (delta, fullText) => {
          if (!started) {
            started = true;
            safeEmit(onEvent, { type: 'provider-start', provider: providerId, model });
          }
          if (typeof onToken === 'function') onToken(delta, fullText, { provider: providerId, model });
        },
      });

      if (!started && result?.text) {
        started = true;
        safeEmit(onEvent, { type: 'provider-start', provider: providerId, model: result.model || model });
        if (typeof onToken === 'function') {
          onToken(result.text, result.text, { provider: providerId, model: result.model || model });
        }
      }

      safeEmit(onEvent, {
        type: 'provider-success',
        provider: providerId,
        model: result.model || model,
        usage: result.usage || null,
      });

      return {
        text: result.text,
        provider: providerId,
        model: result.model || model,
        usage: result.usage || null,
        finishReason: result.finishReason || null,
        attempts,
      };
    } catch (rawError) {
      const normalized = normalizeProviderError(rawError, { provider: providerId, model, signal });

      if (normalized.kind === ErrorKind.ABORTED || isAbortError(rawError, signal) || signal?.aborted) {
        safeEmit(onEvent, { type: 'provider-aborted', provider: providerId, model });
        throw new AssistantError({
          title: 'Generation stopped',
          message: 'Generation was stopped.',
          kind: ErrorKind.ABORTED,
          provider: providerId,
          configuration: false,
          canRetry: true,
          attempts: [...attempts, attemptFromError(normalized, providerId)],
        });
      }

      safeEmit(onEvent, {
        type: 'provider-error',
        provider: providerId,
        model,
        error: {
          kind: normalized.kind,
          message: normalized.message,
          status: normalized.status ?? null,
          partial: normalized.partial,
        },
      });

      // Configuration errors and partial answers never switch providers.
      if (
        normalized.kind === ErrorKind.AUTH ||
        normalized.kind === ErrorKind.INVALID_REQUEST ||
        normalized.kind === ErrorKind.BLOCKED ||
        normalized.partial ||
        !normalized.retryable
      ) {
        throw configurationFailure(
          normalized,
          providerId,
          attempts,
          normalized.partial ? 'The partial response was kept.' : '',
        );
      }

      attempts.push(attemptFromError(normalized, providerId));

      const nextConfigured = order
        .slice(index + 1)
        .find((id) => resolveProviderApiKey(settings, id));
      if (nextConfigured) {
        safeEmit(onEvent, {
          type: 'fallback',
          from: providerId,
          to: nextConfigured,
          error: {
            kind: normalized.kind,
            message: normalized.message,
            status: normalized.status ?? null,
          },
        });
      }
    }
  }

  if (!sawConfiguredProvider) {
    const primaryLabel = PROVIDERS[order[0]]?.label || 'the selected provider';
    const message =
      settings.fallbackEnabled === false
        ? `Automatic fallback is off and ${primaryLabel} has no API key. Add a key in Settings, or turn on automatic fallback and configure a backup provider.`
        : 'Add an API key for Gemini, Groq or OpenRouter in Settings to start chatting. AIDEN will use your chosen provider first and fall back automatically.';
    throw new AssistantError({
      title: 'No AI provider is configured',
      message,
      kind: ErrorKind.CONFIG,
      configuration: true,
      canRetry: false,
      attempts,
    });
  }

  const failedAttempts = attempts.filter((attempt) => attempt.kind !== ErrorKind.CONFIG);
  const lastFailure = failedAttempts[failedAttempts.length - 1];
  const title = 'AIDEN could not get a response';
  let message = 'Every available provider failed. Review the attempts below, then try again.';
  if (failedAttempts.length === 1 && lastFailure) {
    message = `${lastFailure.label} could not answer: ${lastFailure.message} No other configured fallback was available. Check the details below, then try again.`;
  } else if (failedAttempts.length > 1) {
    message =
      'All configured providers failed. AIDEN tried each one in order. Review the attempts below, then try again in a moment.';
  }
  throw new AssistantError({
    title,
    message,
    kind: 'all_failed',
    provider: lastFailure?.provider || null,
    configuration: false,
    canRetry: true,
    attempts,
  });
}

/**
 * Test a provider connection using a key and model from the Settings form.
 * This does not change the saved settings and does not generate content.
 */
export async function testProviderConnection(providerId, { apiKey, model, signal } = {}) {
  const provider = PROVIDERS[providerId];
  if (!provider || !IMPLEMENTATIONS[providerId]) {
    throw new ProviderError('Unknown AI provider.', {
      provider: providerId,
      kind: ErrorKind.CONFIG,
      retryable: false,
    });
  }
  const key = (typeof apiKey === 'string' ? apiKey.trim() : '') || getEnvApiKey(providerId);
  const selectedModel = typeof model === 'string' && model.trim() ? model.trim() : provider.defaultModel;
  if (!key) {
    throw new ProviderError(`Enter a ${provider.shortName} API key first.`, {
      provider: providerId,
      model: selectedModel,
      kind: ErrorKind.CONFIG,
      retryable: false,
    });
  }
  try {
    const result = await IMPLEMENTATIONS[providerId].testConnection({
      apiKey: key,
      model: selectedModel,
      signal,
    });
    return { ...result, provider: providerId, model: selectedModel };
  } catch (error) {
    throw normalizeFetchError(error, { provider: providerId, model: selectedModel, signal });
  }
}

export { ErrorKind };
