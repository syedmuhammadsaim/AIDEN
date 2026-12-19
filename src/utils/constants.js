import { getEnvApiKey } from './env';

/**
 * Central, verified provider catalog and default settings.
 *
 * Model IDs were checked against the official documentation and live catalogs
 * in December 2026. Users can enter a different model ID in Settings when a
 * provider publishes a new one.
 */

export const PROVIDER_ORDER = ['gemini', 'groq', 'openrouter'];

export const PROVIDERS = {
  gemini: {
    id: 'gemini',
    label: 'Google Gemini',
    shortName: 'Gemini',
    role: 'Primary',
    description: 'Google AI Studio models. Gemini Helium is the default for everyday tasks.',
    keyLabel: 'Gemini API key',
    keyPlaceholder: 'Paste your Gemini API key',
    keyHelp: 'Create a key in Google AI Studio. New keys may take up to one minute to activate.',
    keyUrl: 'https://aistudio.google.com/api-keys',
    docsUrl: 'https://ai.google.dev/gemini-api/docs',
    docsLabel: 'Gemini API docs',
    defaultModel: 'gemini-helium',
    modelSuggestions: [
      { value: 'gemini-helium', label: 'Gemini Helium — recommended, stable' },
      { value: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash — stable' },
      { value: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite — stable, low cost' },
      { value: 'gemini-4-carbon', label: 'Gemini Carbon — strongest reasoning' },
      { value: 'gemini-4-neon', label: 'Gemini Neon — fast, frontier' },
    ],
  },
  groq: {
    id: 'groq',
    label: 'Groq',
    shortName: 'Groq',
    role: 'Backup 1',
    description: 'Very fast open models hosted on GroqCloud. Used when Gemini is unavailable.',
    keyLabel: 'Groq API key',
    keyPlaceholder: 'Paste your Groq API key',
    keyHelp: 'Create a key in the GroqCloud console.',
    keyUrl: 'https://console.groq.com/keys',
    docsUrl: 'https://console.groq.com/docs',
    docsLabel: 'Groq API docs',
    defaultModel: 'openai/gpt-oss-120b',
    modelSuggestions: [
      { value: 'openai/gpt-oss-120b', label: 'OpenAI GPT-OSS 120B — recommended, production' },
      { value: 'openai/gpt-oss-20b', label: 'OpenAI GPT-OSS 20B — production, fastest' },
    ],
  },
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter',
    shortName: 'OpenRouter',
    role: 'Backup 2',
    description: 'One API for many model providers. Used when Gemini and Groq are unavailable.',
    keyLabel: 'OpenRouter API key',
    keyPlaceholder: 'Paste your OpenRouter API key',
    keyHelp: 'Create a key in OpenRouter. Paid models need credits; free models are marked :free.',
    keyUrl: 'https://openrouter.ai/keys',
    docsUrl: 'https://openrouter.ai/docs',
    docsLabel: 'OpenRouter API docs',
    defaultModel: '~openai/gpt-sol-latest',
    modelSuggestions: [
      { value: '~openai/gpt-sol-latest', label: 'OpenAI GPT Sol (latest) — paid' },
      { value: '~google/gemini-helium-latest', label: 'Google Gemini Helium (latest) — paid' },
      { value: 'openai/gpt-oss-120b', label: 'OpenAI GPT-OSS 120B — paid' },
      { value: '~z-ai/glm-latest:free', label: 'Z.ai GLM Latest — free tier' },
      { value: 'google/gemma-4-31b-it:free', label: 'Google Gemma 4 31B — free tier' },
    ],
  },
};

export const EMPTY_KEYS = { gemini: '', groq: '', openrouter: '' };

export const DEFAULT_MODELS = {
  gemini: PROVIDERS.gemini.defaultModel,
  groq: PROVIDERS.groq.defaultModel,
  openrouter: PROVIDERS.openrouter.defaultModel,
};

export const DEFAULT_SETTINGS = {
  provider: 'gemini',
  fallbackEnabled: true,
  rememberKeys: false,
  keys: { ...EMPTY_KEYS },
  models: { ...DEFAULT_MODELS },
  customSystemPrompt: '',
  stream: true,
  theme: 'light',
  showTimestamps: true,
  verbosity: 'balanced',
  temperature: 0.7,
  companion: {
    name: 'AIDEN',
    personality: 'friendly',
    avatar: '',
    created: false,
  },
};

export const THEME_OPTIONS = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

export const VERBOSITY_OPTIONS = [
  { value: 'concise', label: 'Concise', hint: 'Short, direct answers' },
  { value: 'balanced', label: 'Balanced', hint: 'Clear answers with useful detail' },
  { value: 'detailed', label: 'Detailed', hint: 'Thorough explanations and examples' },
];

export const PERSONALITY_OPTIONS = [
  { value: 'friendly', label: 'Friendly', hint: 'Warm and approachable' },
  { value: 'funny', label: 'Funny', hint: 'Light and playful' },
  { value: 'caring', label: 'Caring', hint: 'Empathetic and supportive' },
  { value: 'professional', label: 'Professional', hint: 'Clear and formal' },
  { value: 'intelligent', label: 'Intelligent', hint: 'Thoughtful and analytical' },
  { value: 'motivational', label: 'Motivational', hint: 'Encouraging and uplifting' },
  { value: 'educational', label: 'Educational', hint: 'Teaching and explanatory' },
];

export const DEFAULT_COMPANION = {
  name: 'AIDEN',
  personality: 'friendly',
  avatar: '',
  created: false,
};

export const MAX_MESSAGE_LENGTH = 12000;
export const MAX_TITLE_LENGTH = 60;
export const MAX_PROMPT_LENGTH = 8000;
export const MAX_KEY_LENGTH = 400;
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
export const MAX_CONVERSATIONS = 500;

export const HEALTH_LABELS = {
  ok: 'Connected',
  ready: 'Ready',
  not_configured: 'No key',
  rate_limited: 'Rate limited',
  quota: 'Quota reached',
  auth_error: 'Key rejected',
  invalid_request: 'Request rejected',
  offline: 'Network issue',
  service_error: 'Service issue',
  blocked: 'Response blocked',
  error: 'Error',
};

/**
 * Convert a provider error kind into a short health status.
 * @param {string} kind
 * @returns {string}
 */
export function healthStatusForError(kind) {
  switch (kind) {
    case 'rate_limit':
      return 'rate_limited';
    case 'quota':
      return 'quota';
    case 'auth':
      return 'auth_error';
    case 'invalid_request':
      return 'invalid_request';
    case 'network':
    case 'timeout':
      return 'offline';
    case 'server':
      return 'service_error';
    case 'blocked':
      return 'blocked';
    default:
      return 'error';
  }
}

/**
 * Resolve what the provider status dot should show.
 * @param {string} providerId
 * @param {object} settings
 * @param {object} health
 */
export function getProviderStatus(providerId, settings, health = {}) {
  const hasKey = Boolean(settings?.keys?.[providerId]?.trim() || getEnvApiKey(providerId));
  if (!hasKey) {
    return { status: 'not_configured', label: HEALTH_LABELS.not_configured, tone: 'muted' };
  }
  const current = health?.[providerId];
  const status = current?.status || 'ready';
  const tone =
    status === 'ok' || status === 'ready'
      ? 'ok'
      : status === 'rate_limited' || status === 'quota'
        ? 'warn'
        : status === 'not_configured'
          ? 'muted'
          : 'error';
  return {
    status: tone === 'ok' ? status : status,
    label: HEALTH_LABELS[status] || 'Ready',
    tone,
    message: current?.message || '',
  };
}

/**
 * Validate the basic shape of an API key. Provider key formats change, so we
 * only reject empty values, whitespace and clearly unreasonable lengths.
 * @param {string} key
 * @returns {boolean}
 */
export function isValidKeyFormat(key) {
  if (typeof key !== 'string') return false;
  const trimmed = key.trim();
  if (!trimmed) return false;
  if (trimmed.length < 10 || trimmed.length > MAX_KEY_LENGTH) return false;
  return !/\s/.test(trimmed);
}
