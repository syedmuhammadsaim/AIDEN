/**
 * Incremental Server-Sent Events reader for fetch Response bodies.
 * Handles events split across chunks, CRLF line endings, comments and
 * multi-line data fields. Works with Gemini, Groq and OpenRouter streams.
 *
 * @param {Response} response
 * @param {{ signal?: AbortSignal, onData: (data: string) => void }} options
 */
export async function readSSE(response, { signal, onData }) {
  const createAbort = () => {
    try {
      return new DOMException('The request was aborted.', 'AbortError');
    } catch {
      const error = new Error('The request was aborted.');
      error.name = 'AbortError';
      return error;
    }
  };

  const emitEvent = (rawEvent) => {
    const lines = rawEvent.split('\n');
    const dataLines = [];
    for (const line of lines) {
      if (!line || line.startsWith(':')) continue;
      if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).replace(/^ /, ''));
      }
    }
    if (!dataLines.length) return;
    const data = dataLines.join('\n');
    if (data === '') return;
    onData(data);
  };

  // Some environments expose a response without a readable stream. Parse the
  // complete SSE body at once instead.
  if (!response.body || typeof response.body.getReader !== 'function') {
    const text = await response.text();
    const normalized = text.replace(/\r\n?/g, '\n');
    for (const rawEvent of normalized.split('\n\n')) {
      if (signal?.aborted) throw createAbort();
      if (rawEvent.trim()) emitEvent(rawEvent);
    }
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let completed = false;

  try {
    while (true) {
      if (signal?.aborted) throw createAbort();
      const { done, value } = await reader.read();
      if (done) {
        completed = true;
        break;
      }
      if (value) {
        buffer += decoder.decode(value, { stream: true });
        buffer = buffer.replace(/\r\n?/g, '\n');
        let boundary = buffer.indexOf('\n\n');
        while (boundary !== -1) {
          const rawEvent = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          if (rawEvent.trim()) emitEvent(rawEvent);
          if (signal?.aborted) throw createAbort();
          boundary = buffer.indexOf('\n\n');
        }
      }
    }

    buffer += decoder.decode();
    buffer = buffer.replace(/\r\n?/g, '\n');
    if (buffer.trim()) {
      for (const rawEvent of buffer.split('\n\n')) {
        if (rawEvent.trim()) emitEvent(rawEvent);
      }
    }
  } catch (error) {
    if (!completed) {
      try {
        await reader.cancel();
      } catch {
        // Ignore cancel failures.
      }
    }
    throw error;
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // The lock may already be released after cancel().
    }
  }
}
