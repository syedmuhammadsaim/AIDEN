import { describe, it, expect } from 'vitest';
import { reducer } from '../context/ChatContext';

const normalConversation = {
  id: 'normal-1',
  title: 'Normal chat',
  titleEdited: false,
  createdAt: 1,
  updatedAt: 1,
  messages: [{ id: 'n-msg', role: 'user', content: 'hello' }],
};

function baseState() {
  return {
    conversations: [normalConversation],
    activeId: 'normal-1',
    incognito: false,
    incognitoConversations: [],
    activeIncognitoId: null,
    settings: {},
    generation: null,
    error: null,
    providerHealth: {},
    ui: { sidebarOpen: true, settingsOpen: false },
    toasts: [],
    searchQuery: '',
    user: null,
    authReady: true,
    loginPromptOpen: false,
    migrationPromptOpen: false,
    migrationGuestConversations: [],
  };
}

const incognitoConversation = {
  id: 'inc-1',
  title: 'Secret',
  titleEdited: false,
  createdAt: 2,
  updatedAt: 2,
  messages: [],
};

describe('incognito reducer isolation', () => {
  it('starts a clean incognito session and keeps normal chats untouched', () => {
    const next = reducer(baseState(), { type: 'ENTER_INCOGNITO' });

    expect(next.incognito).toBe(true);
    expect(next.incognitoConversations).toEqual([]);
    expect(next.activeIncognitoId).toBeNull();
    expect(next.conversations).toEqual([normalConversation]);
    expect(next.activeId).toBe('normal-1');
  });

  it('does not add incognito chats to normal history or active chat', () => {
    let state = reducer(baseState(), { type: 'ENTER_INCOGNITO' });
    state = reducer(state, { type: 'ADD_CONVERSATION', conversation: incognitoConversation });
    state = reducer(state, {
      type: 'APPEND_MESSAGES',
      incognito: true,
      conversationId: 'inc-1',
      messages: [{ id: 'i-msg', role: 'user', content: 'secret' }],
      title: 'Secret',
    });

    expect(state.conversations).toEqual([normalConversation]);
    expect(state.activeId).toBe('normal-1');
    expect(state.incognitoConversations).toHaveLength(1);
    expect(state.incognitoConversations[0].messages).toHaveLength(1);
    expect(state.activeIncognitoId).toBe('inc-1');
  });

  it('clears incognito memory when exiting and keeps normal history', () => {
    let state = reducer(baseState(), { type: 'ENTER_INCOGNITO' });
    state = reducer(state, { type: 'ADD_CONVERSATION', conversation: incognitoConversation });
    state = reducer(state, { type: 'EXIT_INCOGNITO' });

    expect(state.incognito).toBe(false);
    expect(state.incognitoConversations).toEqual([]);
    expect(state.activeIncognitoId).toBeNull();
    expect(state.conversations).toEqual([normalConversation]);
    expect(state.activeId).toBe('normal-1');
  });

  it('does not let a cloud load overwrite the incognito session', () => {
    let state = reducer(baseState(), { type: 'ENTER_INCOGNITO' });
    state = reducer(state, { type: 'ADD_CONVERSATION', conversation: incognitoConversation });
    state = reducer(state, {
      type: 'SET_CONVERSATIONS',
      conversations: [{ ...normalConversation, id: 'cloud-1', title: 'From cloud' }],
      activeId: 'cloud-1',
    });

    expect(state.incognito).toBe(true);
    expect(state.incognitoConversations).toHaveLength(1);
    expect(state.activeIncognitoId).toBe('inc-1');
    expect(state.conversations[0].id).toBe('cloud-1');
  });

  it('routes a late normal-mode update after mode switch to normal history only', () => {
    let state = reducer(baseState(), { type: 'ENTER_INCOGNITO' });
    state = reducer(state, { type: 'ADD_CONVERSATION', conversation: incognitoConversation });
    state = reducer(state, {
      type: 'UPDATE_MESSAGE',
      incognito: false,
      conversationId: 'normal-1',
      messageId: 'n-msg',
      patch: { content: 'updated normal' },
    });

    expect(state.conversations[0].messages[0].content).toBe('updated normal');
    expect(state.incognitoConversations[0].messages).toEqual([]);
  });

  it('clears incognito chats on a new incognito chat', () => {
    let state = reducer(baseState(), { type: 'ENTER_INCOGNITO' });
    state = reducer(state, { type: 'ADD_CONVERSATION', conversation: incognitoConversation });
    state = reducer(state, { type: 'NEW_CHAT' });

    expect(state.incognito).toBe(true);
    expect(state.incognitoConversations).toEqual([]);
    expect(state.conversations).toEqual([normalConversation]);
  });
});
