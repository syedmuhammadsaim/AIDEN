const ENV_KEY_NAMES = {
  gemini: 'VITE_GEMINI_API_KEY',
  groq: 'VITE_GROQ_API_KEY',
  openrouter: 'VITE_OPENROUTER_API_KEY',
};

export function getEnvApiKey(providerId) {
  if (typeof import.meta === 'undefined' || !import.meta.env) return '';
  const name = ENV_KEY_NAMES[providerId];
  if (!name) return '';
  const value = import.meta.env[name];
  return typeof value === 'string' ? value.trim() : '';
}

export function resolveProviderApiKey(settings, providerId) {
  const stored = typeof settings?.keys?.[providerId] === 'string' ? settings.keys[providerId].trim() : '';
  if (stored) return stored;
  return getEnvApiKey(providerId);
}

export function hasProviderApiKey(settings, providerId) {
  return Boolean(resolveProviderApiKey(settings, providerId));
}