import {
  DEFAULT_MODELS,
  DEFAULT_SETTINGS,
  EMPTY_KEYS,
  MAX_CONVERSATIONS,
  MAX_PROMPT_LENGTH,
  PROVIDER_ORDER,
  THEME_OPTIONS,
  VERBOSITY_OPTIONS,
  DEFAULT_COMPANION,
  PERSONALITY_OPTIONS,
} from './constants';
import { sanitizeConversation } from './conversations';

export const STORAGE_KEYS = Object.freeze({
  CONVERSATIONS: 'aiden.conversations.v1',
  SETTINGS: 'aiden.settings.v1',
  ACTIVE_ID: 'aiden.activeConversation.v1',
  MEMORIES: 'aiden.memories.v1',
});

function defaultStorage() {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

/**
 * Test whether browser storage can be read and written.
 * @param {'localStorage'|'sessionStorage'} type
 */
export function isStorageAvailable(type = 'localStorage') {
  try {
    if (typeof window === 'undefined') return false;
    const storage = window[type];
    const probe = '__aiden_probe__';
    storage.setItem(probe, probe);
    storage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

/**
 * Read JSON safely. Returns undefined when the stored value is corrupted and
 * removes the bad entry so the app can recover on the next load.
 */
function readJSON(storage, key) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (raw === null) return null;
    return JSON.parse(raw);
  } catch {
    try {
      storage.removeItem(key);
    } catch {
      // Ignore storage failures. The app still works in memory.
    }
    return undefined;
  }
}

function writeJSON(storage, key, value) {
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function emptyKeys() {
  return { ...EMPTY_KEYS };
}

/**
 * Normalize settings from storage, imports or the Settings form.
 * @param {unknown} raw
 */
export function sanitizeSettings(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const provider = PROVIDER_ORDER.includes(source.provider) ? source.provider : DEFAULT_SETTINGS.provider;
  const rememberKeys = source.rememberKeys === true;

  const keys = emptyKeys();
  for (const id of PROVIDER_ORDER) {
    const value = source.keys?.[id];
    keys[id] = typeof value === 'string' ? value.trim().slice(0, 400) : '';
  }

  const models = { ...DEFAULT_MODELS };
  for (const id of PROVIDER_ORDER) {
    const value = source.models?.[id];
    if (typeof value === 'string' && value.trim()) models[id] = value.trim().slice(0, 160);
  }

  const temperature = Number(source.temperature);
  const verbosity = VERBOSITY_OPTIONS.some((option) => option.value === source.verbosity)
    ? source.verbosity
    : DEFAULT_SETTINGS.verbosity;
  const theme = THEME_OPTIONS.some((option) => option.value === source.theme)
    ? source.theme
    : DEFAULT_SETTINGS.theme;

  return {
    provider,
    fallbackEnabled: source.fallbackEnabled !== false,
    rememberKeys,
    keys,
    models,
    customSystemPrompt:
      typeof source.customSystemPrompt === 'string'
        ? source.customSystemPrompt.slice(0, MAX_PROMPT_LENGTH)
        : '',
    stream: source.stream !== false,
    theme,
    showTimestamps: source.showTimestamps !== false,
    verbosity,
    temperature: Number.isFinite(temperature) ? Math.min(2, Math.max(0, temperature)) : DEFAULT_SETTINGS.temperature,
    companion: {
      name:
        typeof source.companion?.name === 'string' && source.companion.name.trim()
          ? source.companion.name.trim().slice(0, 40)
          : DEFAULT_COMPANION.name,
      personality: PERSONALITY_OPTIONS.some((option) => option.value === source.companion?.personality)
        ? source.companion.personality
        : DEFAULT_COMPANION.personality,
      avatar: typeof source.companion?.avatar === 'string' ? source.companion.avatar.slice(0, 50_000_000) : '',
      created: source.companion?.created === true,
    },
  };
}

/**
 * Load settings. API keys are loaded only when the user explicitly opted in to
 * remembering them in this browser.
 */
export function loadSettings(storage = defaultStorage()) {
  const parsed = readJSON(storage, STORAGE_KEYS.SETTINGS);
  const settings = sanitizeSettings(parsed && typeof parsed === 'object' ? parsed : {});
  if (!settings.rememberKeys) {
    settings.keys = emptyKeys();
    // Remove any keys left behind by an earlier session.
    if (storage) {
      try {
        const raw = storage.getItem(STORAGE_KEYS.SETTINGS);
        if (raw) {
          const withoutKeys = { ...settings, keys: emptyKeys() };
          writeJSON(storage, STORAGE_KEYS.SETTINGS, withoutKeys);
        }
      } catch {
        // Ignore storage failures.
      }
    }
  }
  return settings;
}

/**
 * Save settings. Keys are written to LocalStorage only with explicit opt-in.
 */
export function saveSettings(settings, storage = defaultStorage()) {
  const clean = sanitizeSettings(settings);
  if (!clean.rememberKeys) clean.keys = emptyKeys();
  return writeJSON(storage, STORAGE_KEYS.SETTINGS, clean);
}

/**
 * Load and sanitize conversation history.
 */
export function loadConversations(storage = defaultStorage()) {
  const parsed = readJSON(storage, STORAGE_KEYS.CONVERSATIONS);
  if (!Array.isArray(parsed)) return [];
  const seenIds = new Set();
  const conversations = [];
  for (const item of parsed) {
    if (conversations.length >= MAX_CONVERSATIONS) break;
    const clean = sanitizeConversation(item, { preserveId: true });
    if (!clean) continue;
    if (seenIds.has(clean.id)) clean.id = `${clean.id}_${conversations.length}`;
    seenIds.add(clean.id);
    conversations.push(clean);
  }
  return conversations;
}

export function saveConversations(conversations, storage = defaultStorage()) {
  if (!Array.isArray(conversations)) return false;
  const trimmed = conversations.slice(0, MAX_CONVERSATIONS);
  return writeJSON(storage, STORAGE_KEYS.CONVERSATIONS, trimmed);
}

export function loadActiveId(storage = defaultStorage()) {
  const parsed = readJSON(storage, STORAGE_KEYS.ACTIVE_ID);
  return typeof parsed === 'string' && parsed ? parsed : null;
}

export function saveActiveId(activeId, storage = defaultStorage()) {
  if (!storage) return false;
  try {
    if (activeId) storage.setItem(STORAGE_KEYS.ACTIVE_ID, JSON.stringify(activeId));
    else storage.removeItem(STORAGE_KEYS.ACTIVE_ID);
    return true;
  } catch {
    return false;
  }
}

/**
 * Approximate size of AIDEN data held in LocalStorage, in bytes.
 */
export function estimateStorageUsage(storage = defaultStorage()) {
  if (!storage) return 0;
  let bytes = 0;
  try {
    for (const key of Object.values(STORAGE_KEYS)) {
      const value = storage.getItem(key);
      if (value) bytes += (key.length + value.length) * 2;
    }
  } catch {
    return 0;
  }
  return bytes;
}

/**
 * Remove every AIDEN LocalStorage entry.
 */
export function loadMemories(storage = defaultStorage()) {
  const parsed = readJSON(storage, STORAGE_KEYS.MEMORIES);
  if (!Array.isArray(parsed)) return [];
  const seen = new Set();
  const memories = [];
  for (const item of parsed) {
    if (!item || typeof item !== 'object') continue;
    const text = typeof item.text === 'string' ? item.text.trim().slice(0, 500) : '';
    if (!text) continue;
    const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 80) : `mem_${memories.length}`;
    if (seen.has(id)) continue;
    seen.add(id);
    memories.push({ id, text, createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now() });
  }
  return memories.slice(0, 200);
}

export function saveMemories(memories, storage = defaultStorage()) {
  if (!Array.isArray(memories)) return false;
  return writeJSON(storage, STORAGE_KEYS.MEMORIES, memories.slice(0, 200));
}

export function clearStoredAppData(storage = defaultStorage()) {
  if (!storage) return false;
  try {
    for (const key of Object.values(STORAGE_KEYS)) storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
