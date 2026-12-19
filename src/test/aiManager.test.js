import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateResponse } from '../services/aiManager';

function geminiSse(chunks) {
  return chunks.map((chunk) => `data: ${JSON.stringify(chunk)}\n\n`).join('');
}

function openAiSse(chunks) {
  return chunks.map((chunk) => `data: ${JSON.stringify(chunk)}\n\n`).join('') + 'data: [DONE]\n\n';
}

describe('generateResponse', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('does not fall back when Gemini rejects the key', async () => {
    const fetchMock = vi.fn(async (url) => {
      if (String(url).includes('streamGenerateContent')) {
        return new Response(JSON.stringify({ error: { message: 'API key not valid', status: 'INVALID_ARGUMENT' } }), {
          status: 400,
          headers: { 'content-type': 'application/json' },
        });
      }
      throw new Error(`Unexpected URL: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const settings = {
      provider: 'gemini',
      fallbackEnabled: true,
      stream: true,
      temperature: 0.7,
      customSystemPrompt: '',
      verbosity: 'balanced',
      keys: { gemini: 'bad-key-1234567890', groq: 'groq-key-1234567890', openrouter: '' },
      models: { gemini: 'gemini-helium', groq: 'openai/gpt-oss-120b', openrouter: '~openai/gpt-sol-latest' },
    };

    await expect(generateResponse({ messages: [{ role: 'user', content: 'Hi' }], settings })).rejects.toMatchObject({
      kind: 'auth',
      provider: 'gemini',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('falls back from Gemini to Groq on a rate limit', async () => {
    let geminiCalls = 0;
    const fetchMock = vi.fn(async (url) => {
      if (String(url).includes('streamGenerateContent')) {
        geminiCalls += 1;
        return new Response(JSON.stringify({ error: { message: 'rate limit', status: 'RESOURCE_EXHAUSTED' } }), {
          status: 429,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (String(url).includes('chat/completions')) {
        return new Response(
          openAiSse([{ choices: [{ delta: { content: 'Backup answer' }, finish_reason: 'stop' }] }]),
          { status: 200, headers: { 'content-type': 'text/event-stream' } },
        );
      }
      throw new Error(`Unexpected URL: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const events = [];
    const settings = {
      provider: 'gemini',
      fallbackEnabled: true,
      stream: true,
      temperature: 0.7,
      customSystemPrompt: '',
      verbosity: 'balanced',
      keys: { gemini: 'gemini-key-1234567890', groq: 'groq-key-1234567890', openrouter: '' },
      models: { gemini: 'gemini-helium', groq: 'openai/gpt-oss-120b', openrouter: '~openai/gpt-sol-latest' },
    };

    const result = await generateResponse({
      messages: [{ role: 'user', content: 'Hi' }],
      settings,
      onEvent: (event) => events.push(event),
    });

    expect(result.provider).toBe('groq');
    expect(result.text).toBe('Backup answer');
    expect(events.some((event) => event.type === 'fallback' && event.from === 'gemini' && event.to === 'groq')).toBe(true);
    expect(geminiCalls).toBe(1);
  });

  it('streams Gemini text when the request succeeds', async () => {
    const fetchMock = vi.fn(async (url) => {
      if (String(url).includes('streamGenerateContent')) {
        return new Response(
          geminiSse([
            { candidates: [{ content: { parts: [{ text: 'Hello' }] } }] },
            { candidates: [{ content: { parts: [{ text: ' world' }] }, finishReason: 'STOP' }] },
          ]),
          { status: 200, headers: { 'content-type': 'text/event-stream' } },
        );
      }
      throw new Error(`Unexpected URL: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const settings = {
      provider: 'gemini',
      fallbackEnabled: false,
      stream: true,
      temperature: 0.7,
      customSystemPrompt: '',
      verbosity: 'balanced',
      keys: { gemini: 'gemini-key-1234567890', groq: '', openrouter: '' },
      models: { gemini: 'gemini-helium', groq: 'openai/gpt-oss-120b', openrouter: '~openai/gpt-sol-latest' },
    };

    const result = await generateResponse({ messages: [{ role: 'user', content: 'Hi' }], settings });
    expect(result.provider).toBe('gemini');
    expect(result.text).toBe('Hello world');
  });
});