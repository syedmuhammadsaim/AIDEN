export const ErrorKind = Object.freeze({
  CONFIG: 'config',
  AUTH: 'auth',
  INVALID_REQUEST: 'invalid_request',
  RATE_LIMIT: 'rate_limit',
  QUOTA: 'quota',
  SERVER: 'server',
  NETWORK: 'network',
  TIMEOUT: 'timeout',
  BLOCKED: 'blocked',
  EMPTY: 'empty',
  BAD_RESPONSE: 'bad_response',
  ABORTED: 'aborted',
  UNKNOWN: 'unknown',
});

const SECRET_PATTERNS = [
  /AIza[0-9A-Za-z\-_]{10,}/g,
  /gsk_[0-9A-Za-z]{10,}/g,
  /sk-or-v1-[0-9a-f]{10,}/gi,
  /sk-[0-9A-Za-z_-]{16,}/g,
  /Bearer\s+[A-Za-z0-9._-]{10,}/gi,
];

/**
 * Remove anything that looks like an API key from text that may be shown in
 * the interface or written to logs.
 * @param {unknown} value
 * @returns {string}
 */
export function redactSecrets(value) {
  let text = typeof value === 'string' ? value : String(value ?? '');
  for (const pattern of SECRET_PATTERNS) {
    text = text.replace(pattern, '[redacted]');
  }
  return text;
}

/**
 * Shorten text to a maximum length, adding an ellipsis when cut.
 * @param {unknown} value
 * @param {number} max
 * @returns {string}
 */
export function truncate(value, max = 300) {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

/**
 * Extract a readable message from an unknown thrown value.
 * @param {unknown} error
 * @param {string} fallback
 * @returns {string}
 */
export function errorMessage(error, fallback = 'Something went wrong.') {
  if (error && typeof error === 'object' && typeof error.message === 'string' && error.message.trim()) {
    return redactSecrets(error.message.trim());
  }
  if (typeof error === 'string' && error.trim()) return redactSecrets(error.trim());
  return fallback;
}
