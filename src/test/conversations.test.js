import { describe, expect, it } from 'vitest';
import {
  generateTitle,
  sanitizeConversation,
  parseConversationFile,
} from '../utils/conversations';

describe('generateTitle', () => {
  it('removes code fences and capitalizes the first word', () => {
    expect(generateTitle('```js\\nconst x = 1;\\n``` explain this')).toBe('Explain this');
  });

  it('truncates long titles', () => {
    const title = generateTitle('a '.repeat(80));
    expect(title.length).toBeLessThanOrEqual(50);
    expect(title.endsWith('…')).toBe(true);
  });
});

describe('sanitizeConversation', () => {
  it('drops invalid messages and preserves valid ones', () => {
    const conversation = sanitizeConversation({
      title: '  Test  ',
      messages: [
        { role: 'user', content: 'Hello', createdAt: 1000 },
        { role: 'assistant', content: '', createdAt: 1001 },
        { role: 'system', content: 'ignored', createdAt: 1002 },
      ],
    });
    expect(conversation.title).toBe('Test');
    expect(conversation.messages).toHaveLength(1);
    expect(conversation.messages[0].role).toBe('user');
  });
});

describe('parseConversationFile', () => {
  it('accepts an AIDEN export and renames nothing invalid', () => {
    const result = parseConversationFile(JSON.stringify({
      conversations: [{ messages: [{ role: 'user', content: 'Hi' }] }],
    }));
    expect(result.conversations).toHaveLength(1);
    expect(result.skipped).toBe(0);
  });

  it('rejects files without conversations', () => {
    expect(() => parseConversationFile('{}')).toThrow();
  });
});