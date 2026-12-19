import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadSettings, sanitizeSettings, STORAGE_KEYS } from '../utils/storage';

describe('sanitizeSettings', () => {
  it('normalizes settings without changing in-memory keys', () => {
    const settings = sanitizeSettings({
      rememberKeys: false,
      keys: { gemini: 'secret-key-1234567890', groq: '', openrouter: '' },
    });
    expect(settings.keys.gemini).toBe('secret-key-1234567890');
  });

  it('keeps keys when remembering is enabled', () => {
    const settings = sanitizeSettings({
      rememberKeys: true,
      keys: { gemini: 'secret-key-1234567890', groq: '', openrouter: '' },
    });
    expect(settings.keys.gemini).toBe('secret-key-1234567890');
  });
});

describe('loadSettings', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });
  afterEach(() => {
    window.localStorage.clear();
  });

  it('returns defaults when storage is empty', () => {
    const settings = loadSettings();
    expect(settings.provider).toBe('gemini');
    expect(settings.keys.gemini).toBe('');
  });

  it('removes keys from storage when remembering is off', () => {
    window.localStorage.setItem(
      STORAGE_KEYS.SETTINGS,
      JSON.stringify({ rememberKeys: false, keys: { gemini: 'secret-key-1234567890', groq: '', openrouter: '' } }),
    );
    const settings = loadSettings();
    expect(settings.keys.gemini).toBe('');
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEYS.SETTINGS));
    expect(stored.keys.gemini).toBe('');
  });
});