import {
  MAX_CONVERSATIONS,
  MAX_IMPORT_BYTES,
  MAX_MESSAGE_LENGTH,
  MAX_TITLE_LENGTH,
  PROVIDER_ORDER,
} from './constants';
import { startOfDay } from './format';

const MAX_IMPORTED_MESSAGE_LENGTH = 200000;

/**
 * Create a reasonably unique ID without requiring a backend.
 * @param {string} prefix
 */
export function createId(prefix = '') {
  let id;
  try {
    if (typeof globalThis.crypto?.randomUUID === 'function') {
      id = globalThis.crypto.randomUUID();
    }
  } catch {
    // Fall through to the timestamp-based ID.
  }
  if (!id) {
    id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
  return `${prefix}${id}`;
}

/**
 * Turn the first user message into a short, readable conversation title.
 * @param {string} text
 * @returns {string}
 */
export function generateTitle(text) {
  const cleaned = String(text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_~|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return 'New chat';

  const limit = 48;
  if (cleaned.length <= limit) {
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }

  let cut = cleaned.slice(0, limit);
  const lastSpace = cut.lastIndexOf(' ');
  if (lastSpace > 21) cut = cut.slice(0, lastSpace);
  cut = cut.replace(/[\s,.;:!?-]+$/, '');
  return `${cut.charAt(0).toUpperCase()}${cut.slice(1)}…`;
}

/**
 * Clean a user-provided conversation title.
 * @param {unknown} raw
 * @param {string} fallback
 */
export function sanitizeTitle(raw, fallback = 'New chat') {
  const title = String(raw ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_TITLE_LENGTH);
  return title || fallback;
}

function safeTimestamp(value, fallback) {
  const number = typeof value === 'number' ? value : Date.parse(value);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

function safeString(value, max = 160) {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

/**
 * Validate and normalize one imported/saved message.
 * @param {unknown} raw
 * @param {number} index
 * @returns {object|null}
 */
export function sanitizeMessage(raw, index = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const role = raw.role === 'assistant' ? 'assistant' : raw.role === 'user' ? 'user' : null;
  if (!role) return null;
  if (typeof raw.content !== 'string') return null;
  const content = raw.content.slice(0, MAX_IMPORTED_MESSAGE_LENGTH);
  if (!content.trim()) return null;

  const now = Date.now() + index;
  const message = {
    id: safeString(raw.id, 80) || createId('msg_'),
    role,
    content,
    createdAt: safeTimestamp(raw.createdAt, now),
  };

  if (role === 'assistant') {
    if (typeof raw.provider === 'string' && PROVIDER_ORDER.includes(raw.provider)) {
      message.provider = raw.provider;
    }
    const model = safeString(raw.model, 160);
    if (model) message.model = model;
    const notice = safeString(raw.fallbackNotice, 500);
    if (notice) message.fallbackNotice = notice;
    if (raw.stopped === true) message.stopped = true;
    if (raw.error && typeof raw.error === 'object') {
      const title = safeString(raw.error.title, 160);
      const text = safeString(raw.error.message, 1200);
      if (title || text) {
        message.interrupted = true;
        message.error = {
          title: title || 'Response interrupted',
          message: text || 'The response could not be completed.',
        };
      }
    }
  }

  return message;
}

/**
 * Validate and normalize one saved or imported conversation.
 * @param {unknown} raw
 * @param {{ preserveId?: boolean }} options
 * @returns {object|null}
 */
export function sanitizeConversation(raw, { preserveId = true } = {}) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.messages)) return null;

  const now = Date.now();
  const seenIds = new Set();
  const messages = [];
  raw.messages.forEach((item, index) => {
    const message = sanitizeMessage(item, index);
    if (!message) return;
    if (seenIds.has(message.id)) message.id = createId('msg_');
    seenIds.add(message.id);
    messages.push(message);
  });
  if (!messages.length) return null;

  const firstUser = messages.find((m) => m.role === 'user');
  const fallbackTitle = generateTitle(firstUser?.content || '');
  const createdAt = safeTimestamp(raw.createdAt, messages[0].createdAt || now);
  const lastAt = messages[messages.length - 1].createdAt || createdAt;
  const updatedAt = safeTimestamp(raw.updatedAt, Math.max(createdAt, lastAt));

  return {
    id: preserveId && typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 80) : createId('conv_'),
    title: sanitizeTitle(raw.title, fallbackTitle),
    titleEdited: raw.titleEdited === true,
    createdAt,
    updatedAt,
    messages,
  };
}

/**
 * Build a clean export object. Pending/transient fields are not exported.
 * @param {object[]} conversations
 */
export function buildExportPayload(conversations) {
  return {
    app: 'AIDEN',
    version: 1,
    exportedAt: new Date().toISOString(),
    count: conversations.length,
    conversations: conversations.map((conversation) => ({
      id: conversation.id,
      title: conversation.title,
      titleEdited: Boolean(conversation.titleEdited),
      createdAt: conversation.createdAt,
      updatedAt: conversation.updatedAt,
      messages: conversation.messages
        .filter((message) => !message.pending && typeof message.content === 'string' && message.content.trim())
        .map((message) => {
          const clean = {
            id: message.id,
            role: message.role,
            content: message.content,
            createdAt: message.createdAt,
          };
          if (message.role === 'assistant') {
            if (message.provider) clean.provider = message.provider;
            if (message.model) clean.model = message.model;
            if (message.fallbackNotice) clean.fallbackNotice = message.fallbackNotice;
            if (message.stopped) clean.stopped = true;
            if (message.error) clean.error = message.error;
          }
          return clean;
        }),
    })),
  };
}

/**
 * Parse an imported JSON file. Accepts an AIDEN export, an object with a
 * `conversations` array, a bare array of conversations, or one conversation.
 * Imported conversations always get new IDs so existing chats are untouched.
 * @param {string} text
 * @returns {{ conversations: object[], skipped: number }}
 */
export function parseConversationFile(text) {
  if (typeof text !== 'string' || !text.trim()) {
    throw new Error('The selected file is empty.');
  }
  if (text.length > MAX_IMPORT_BYTES) {
    throw new Error('The file is too large. Import files must be 5 MB or smaller.');
  }

  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file is not valid JSON. Choose an AIDEN export file.');
  }

  let items;
  if (Array.isArray(data)) {
    items = data;
  } else if (data && typeof data === 'object' && Array.isArray(data.conversations)) {
    items = data.conversations;
  } else if (data && typeof data === 'object' && Array.isArray(data.messages)) {
    items = [data];
  } else {
    throw new Error('This file does not contain AIDEN conversations.');
  }

  if (!items.length) {
    throw new Error('This file does not contain any conversations.');
  }

  const conversations = [];
  let skipped = 0;
  for (const item of items) {
    if (conversations.length >= MAX_CONVERSATIONS) {
      skipped += 1;
      continue;
    }
    const clean = sanitizeConversation(item, { preserveId: false });
    if (clean) conversations.push(clean);
    else skipped += 1;
  }

  if (!conversations.length) {
    throw new Error('No valid conversations were found in this file.');
  }

  return { conversations, skipped };
}

/**
 * Does a conversation match the sidebar search query?
 */
export function conversationMatches(conversation, rawQuery) {
  const query = String(rawQuery || '').trim().toLowerCase();
  if (!query) return true;
  if (conversation.title.toLowerCase().includes(query)) return true;
  return conversation.messages.some((message) => message.content.toLowerCase().includes(query));
}

/**
 * Group conversations into date buckets for the sidebar, newest first.
 * @param {object[]} conversations
 * @returns {{ label: string, items: object[] }[]}
 */
export function groupConversations(conversations, now = Date.now()) {
  const today = startOfDay(now);
  const dayMs = 24 * 60 * 60 * 1000;
  const buckets = [
    { label: 'Today', items: [] },
    { label: 'Yesterday', items: [] },
    { label: 'Previous 7 days', items: [] },
    { label: 'Older', items: [] },
  ];

  for (const conversation of [...conversations].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))) {
    const day = startOfDay(conversation.updatedAt || now);
    if (day >= today) buckets[0].items.push(conversation);
    else if (day >= today - dayMs) buckets[1].items.push(conversation);
    else if (day >= today - 7 * dayMs) buckets[2].items.push(conversation);
    else buckets[3].items.push(conversation);
  }

  return buckets.filter((bucket) => bucket.items.length > 0);
}

export { MAX_MESSAGE_LENGTH, MAX_TITLE_LENGTH };
