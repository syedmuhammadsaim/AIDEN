import { PROVIDERS } from '../utils/constants';
import { ErrorKind, redactSecrets, truncate } from '../utils/errors';

/**
 * Error kinds that are safe to retry on the next configured provider. These
 * are temporary outages, rate limits, quota limits, network problems or
 * malformed/empty upstream responses. Authentication and invalid-request
 * errors are deliberately excluded: they are configuration problems.
 */
export const FALLBACK_KINDS = new Set([
  ErrorKind.RATE_LIMIT,
  ErrorKind.QUOTA,
  ErrorKind.SERVER,
  ErrorKind.NETWORK,
  ErrorKind.TIMEOUT,
  ErrorKind.EMPTY,
  ErrorKind.BAD_RESPONSE,
  ErrorKind.UNKNOWN,
]);

export class ProviderError extends Error {
  /**
   * @param {string} message
   * @param {object} options
   */
  constructor(message, options = {}) {
    super(message);
    this.name = 'ProviderError';
    this.provider = options.provider || '';
    this.model = options.model || '';
    this.kind = options.kind || ErrorKind.UNKNOWN;
    this.status = options.status ?? null;
    this.retryable = options.retryable ?? FALLBACK_KINDS.has(this.kind);
    this.partial = options.partial === true;
    this.details = options.details || '';
  }
}

export function isAbortError(error, signal) {
  if (signal?.aborted) return true;
  if (!error) return false;
  return error.name === 'AbortError' || error.code === 20 || error.code === 'ERR_CANCELED';
}

function labelFor(provider) {
  return PROVIDERS[provider]?.label || 'The provider';
}

/**
 * Map an HTTP status and provider error body to a classified ProviderError.
 */
export function createHttpError({ provider, model, status, rawMessage = '', apiStatus = '' }) {
  const label = labelFor(provider);
  const raw = redactSecrets(String(rawMessage || '')).replace(/\s+/g, ' ').trim();
  const reason = truncate(raw, 280);
  const search = `${apiStatus} ${raw}`.toLowerCase();
  const detail = reason ? ` Provider said: “${reason}”` : '';

  const make = (kind, message, retryable) =>
    new ProviderError(message, { provider, model, kind, status, retryable, details: reason });

  // Gemini reports an invalid API key as HTTP 400 with API_KEY_INVALID in details.
  const keyProblem =
    /api[_ ]?key[_ ]?(not valid|invalid|expired|missing)|invalid[_ ]api[_ ]key|incorrect api key|api_key_invalid/.test(
      search,
    );

  if (status === 400 && keyProblem) {
    return make(ErrorKind.AUTH, `${label} says the API key is not valid.${detail}`, false);
  }
  if (status === 401) {
    return make(ErrorKind.AUTH, `${label} rejected the API key (401).${detail}`, false);
  }
  if (status === 403) {
    return make(ErrorKind.AUTH, `${label} denied access for this API key (403).${detail}`, false);
  }
  if (status === 402) {
    return make(
      ErrorKind.QUOTA,
      `${label} says the account has no remaining credits (402).${detail}`,
      true,
    );
  }
  if (status === 429) {
    const quota = /quota|billing|credit|spending limit|daily limit|insufficient|exceeded/.test(search);
    if (quota) {
      return make(
        ErrorKind.QUOTA,
        `${label} reports that the quota or rate limit was reached (429).${detail}`,
        true,
      );
    }
    return make(
      ErrorKind.RATE_LIMIT,
      `${label} is rate limiting requests right now (429).${detail}`,
      true,
    );
  }
  if (status === 408 || status === 504) {
    return make(ErrorKind.TIMEOUT, `${label} timed out (${status}).${detail}`, true);
  }
  if (status >= 500) {
    return make(ErrorKind.SERVER, `${label} is having a service problem (${status}).${detail}`, true);
  }
  if (status >= 400) {
    return make(
      ErrorKind.INVALID_REQUEST,
      `${label} rejected the request (${status}).${detail}`,
      false,
    );
  }
  return make(ErrorKind.UNKNOWN, `${label} returned an unexpected error.${detail}`, true);
}

/**
 * Read an error response and convert it into a ProviderError.
 */
export async function errorFromResponse(response, { provider, model }) {
  let raw = '';
  let apiStatus = '';
  try {
    const text = await response.text();
    if (text) {
      try {
        const data = JSON.parse(text);
        const err = data?.error;
        if (typeof err === 'string') {
          raw = err;
        } else if (err && typeof err === 'object') {
          raw = typeof err.message === 'string' ? err.message : typeof err.error === 'string' ? err.error : '';
          if (!raw && err.metadata && typeof err.metadata.raw === 'string') raw = err.metadata.raw;
          const reasons = Array.isArray(err.details)
            ? err.details.map((item) => item?.reason).filter(Boolean)
            : [];
          apiStatus = [err.status, err.type, err.code, ...reasons].filter(Boolean).join(' ');
        } else if (typeof data?.message === 'string') {
          raw = data.message;
        } else {
          raw = text;
        }
      } catch {
        raw = text;
      }
    }
  } catch {
    // The body could not be read. The status code is still useful.
  }
  return createHttpError({ provider, model, status: response.status, rawMessage: raw, apiStatus });
}

/**
 * Normalize a provider error that arrived inside a successful HTTP response
 * (for example an SSE `error` field or a streaming error payload).
 */
export function createStreamPayloadError({ provider, model, error }) {
  const label = labelFor(provider);
  if (error && typeof error === 'object') {
    const status = Number(error.code ?? error.status ?? 0);
    const rawMessage =
      typeof error.message === 'string'
        ? error.message
        : typeof error.metadata?.raw === 'string'
          ? error.metadata.raw
          : JSON.stringify(error).slice(0, 300);
    const apiStatus = [error.status, error.type, error.code].filter(Boolean).join(' ');
    if (Number.isFinite(status) && status >= 400 && status < 600) {
      return createHttpError({ provider, model, status, rawMessage, apiStatus });
    }
    return new ProviderError(`${label} reported an error during the response: ${truncate(redactSecrets(rawMessage), 260)}`, {
      provider,
      model,
      kind: ErrorKind.SERVER,
      retryable: true,
      details: truncate(redactSecrets(rawMessage), 280),
    });
  }
  const raw = typeof error === 'string' ? error : 'Unknown error';
  return new ProviderError(`${label} reported an error during the response: ${truncate(redactSecrets(raw), 260)}`, {
    provider,
    model,
    kind: ErrorKind.SERVER,
    retryable: true,
    details: truncate(redactSecrets(raw), 280),
  });
}

/**
 * Convert fetch/network/abort exceptions into ProviderError.
 */
export function normalizeFetchError(error, { provider, model, signal } = {}) {
  if (error instanceof ProviderError) return error;
  if (isAbortError(error, signal)) {
    return new ProviderError('Generation was stopped.', {
      provider,
      model,
      kind: ErrorKind.ABORTED,
      retryable: false,
    });
  }
  const label = labelFor(provider);
  const raw = error && typeof error === 'object' && 'message' in error ? String(error.message) : String(error ?? '');
  const networkLike =
    error instanceof TypeError ||
    /failed to fetch|networkerror|network error|load failed|fetch failed|err_name_not_resolved|econnrefused|enotfound|socket|connection/i.test(
      raw,
    );
  if (networkLike) {
    return new ProviderError(
      `AIDEN could not reach ${label}. Check your internet connection or whether a browser extension is blocking the request.`,
      { provider, model, kind: ErrorKind.NETWORK, retryable: true, details: redactSecrets(raw) },
    );
  }
  return new ProviderError(`${label} failed unexpectedly: ${truncate(redactSecrets(raw || 'Unknown error'), 240)}`, {
    provider,
    model,
    kind: ErrorKind.UNKNOWN,
    retryable: true,
    details: redactSecrets(raw),
  });
}

export function malformedResponseError({ provider, model, message = 'The provider returned a malformed response.' }) {
  return new ProviderError(message, {
    provider,
    model,
    kind: ErrorKind.BAD_RESPONSE,
    retryable: true,
  });
}

export function normalizeProviderError(error, options = {}) {
  if (error instanceof ProviderError) return error;
  return normalizeFetchError(error, options);
}

export function isFallbackEligible(error) {
  return Boolean(error?.retryable) && FALLBACK_KINDS.has(error?.kind);
}
