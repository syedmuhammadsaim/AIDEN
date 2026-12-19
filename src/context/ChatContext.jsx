import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useReducer,
} from 'react';
import { applyTheme } from '../utils/theme';
import {
  createId,
  generateTitle,
  sanitizeTitle,
  sanitizeConversation,
  buildExportPayload,
  parseConversationFile,
  conversationMatches,
} from '../utils/conversations';
import {
  loadSettings,
  saveSettings as persistSettings,
  loadConversations,
  saveConversations,
  loadActiveId,
  saveActiveId,
} from '../utils/storage';
import { downloadTextFile, fileTimestamp } from '../utils/download';
import { copyText } from '../utils/copy';
import { generateResponse, testProviderConnection } from '../services/aiManager';
import { onAuthStateChanged, signInWithPopup, signOut, deleteUser } from 'firebase/auth';
import { auth, googleProvider, isFirebaseConfigured } from '../services/firebase';
import {
  fetchCloudConversations,
  saveCloudConversation,
  deleteCloudConversation,
  deleteAllCloudConversations,
} from '../services/cloud';
import { PROVIDERS, MAX_MESSAGE_LENGTH, MAX_TITLE_LENGTH } from '../utils/constants';
import { sanitizeSettings } from '../utils/storage';
import { idbGet, idbSet, idbDelete } from '../utils/idb';

const ChatContext = createContext(null);

const initialState = {
  conversations: [],
  activeId: null,
  settings: loadSettings(),
  generation: null,
  error: null,
  providerHealth: {},
  ui: { sidebarOpen: false, settingsOpen: false },
  toasts: [],
  searchQuery: '',
  user: null,
  authReady: false,
  loginPromptOpen: false,
  migrationPromptOpen: false,
  migrationGuestConversations: [],
};

function init() {
  const conversations = loadConversations();
  const activeId = loadActiveId();
  const resolvedActive = conversations.some((item) => item.id === activeId)
    ? activeId
    : conversations[0]?.id || null;
  const desktop = typeof window !== 'undefined' && window.matchMedia('(min-width: 769px)').matches;
  return {
    ...initialState,
    conversations,
    activeId: resolvedActive,
    settings: loadSettings(),
    ui: { sidebarOpen: desktop, settingsOpen: false },
  };
}

function reducer(state, action) {
  switch (action.type) {
    case 'SET_ACTIVE':
      return { ...state, activeId: action.id };
    case 'NEW_CHAT':
      return { ...state, activeId: null };
    case 'ADD_CONVERSATION':
      return {
        ...state,
        conversations: [action.conversation, ...state.conversations].slice(0, 500),
        activeId: action.conversation.id,
      };
    case 'RENAME_CONVERSATION':
      return {
        ...state,
        conversations: state.conversations.map((conversation) =>
          conversation.id === action.id
            ? { ...conversation, title: action.title, titleEdited: true, updatedAt: Date.now() }
            : conversation,
        ),
      };
    case 'DELETE_CONVERSATION': {
      const remaining = state.conversations.filter((conversation) => conversation.id !== action.id);
      const activeId = state.activeId === action.id ? remaining[0]?.id || null : state.activeId;
      return { ...state, conversations: remaining, activeId };
    }
    case 'CLEAR_CONVERSATIONS':
      return { ...state, conversations: [], activeId: null };
    case 'APPEND_MESSAGES': {
      const now = Date.now();
      return {
        ...state,
        conversations: state.conversations.map((conversation) =>
          conversation.id === action.conversationId
            ? {
                ...conversation,
                messages: [...conversation.messages, ...action.messages],
                updatedAt: now,
                title:
                  action.title && !conversation.titleEdited ? action.title : conversation.title,
                titleEdited: conversation.titleEdited,
              }
            : conversation,
        ),
      };
    }
    case 'UPDATE_MESSAGE': {
      const now = Date.now();
      return {
        ...state,
        conversations: state.conversations.map((conversation) =>
          conversation.id === action.conversationId
            ? {
                ...conversation,
                messages: conversation.messages.map((message) =>
                  message.id === action.messageId ? { ...message, ...action.patch } : message,
                ),
                updatedAt: now,
              }
            : conversation,
        ),
      };
    }
    case 'TRIM_AFTER': {
      return {
        ...state,
        conversations: state.conversations.map((conversation) =>
          conversation.id === action.conversationId
            ? { ...conversation, messages: conversation.messages.slice(0, action.index + 1) }
            : conversation,
        ),
      };
    }
    case 'SET_SETTINGS':
      return { ...state, settings: sanitizeSettings(action.settings) };
    case 'SET_DEFAULT_PROVIDER':
      return { ...state, settings: sanitizeSettings({ ...state.settings, provider: action.provider }) };
    case 'SET_SEARCH':
      return { ...state, searchQuery: action.query };
    case 'SET_SIDEBAR':
      return { ...state, ui: { ...state.ui, sidebarOpen: action.open } };
    case 'SET_SETTINGS_OPEN':
      return { ...state, ui: { ...state.ui, settingsOpen: action.open } };
    case 'SET_GENERATION':
      return { ...state, generation: action.generation };
    case 'CLEAR_GENERATION':
      return { ...state, generation: null };
    case 'SET_ERROR':
      return { ...state, error: action.error };
    case 'CLEAR_ERROR':
      return { ...state, error: null };
    case 'SET_HEALTH':
      return {
        ...state,
        providerHealth: { ...state.providerHealth, [action.provider]: action.health },
      };
    case 'ADD_TOAST':
      return { ...state, toasts: [...state.toasts, action.toast] };
    case 'REMOVE_TOAST':
      return { ...state, toasts: state.toasts.filter((toast) => toast.id !== action.id) };
    case 'IMPORT_CONVERSATIONS':
      return {
        ...state,
        conversations: [...action.conversations, ...state.conversations].slice(0, 500),
        activeId: action.conversations[0]?.id || state.activeId,
      };
    case 'SET_CONVERSATIONS':
      return {
        ...state,
        conversations: action.conversations,
        activeId: action.activeId !== undefined ? action.activeId : action.conversations[0]?.id || null,
      };
    case 'SET_USER':
      return { ...state, user: action.user };
    case 'SET_AUTH_READY':
      return { ...state, authReady: true };
    case 'SET_LOGIN_PROMPT':
      return { ...state, loginPromptOpen: action.open };
    case 'SET_MIGRATION_PROMPT':
      return {
        ...state,
        migrationPromptOpen: action.open,
        migrationGuestConversations: action.conversations || [],
      };
    case 'SET_GUEST_DATA':
      return {
        ...state,
        ...action.data,
      };
    default:
      return state;
  }
}

export function ChatProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, init);
  const abortRef = useRef(null);
  const settingsTimer = useRef(null);
  const toastTimers = useRef(new Map());

  const activeConversation = useMemo(
    () => state.conversations.find((conversation) => conversation.id === state.activeId) || null,
    [state.conversations, state.activeId],
  );

  useEffect(() => {
    if (settingsTimer.current) clearTimeout(settingsTimer.current);
    settingsTimer.current = setTimeout(() => {
      persistSettingsWithImage(state.settings);
    }, 100);
    return () => {
      if (settingsTimer.current) clearTimeout(settingsTimer.current);
    };
  }, [state.settings]);

  const settingsRef = useRef(state.settings);
  useEffect(() => {
    settingsRef.current = state.settings;
  }, [state.settings]);

  const persistSettingsWithImage = useCallback(async (nextSettings) => {
    const companion = { ...(nextSettings?.companion || {}) };
    if (typeof companion.avatar === 'string' && companion.avatar.startsWith('data:')) {
      try {
        await idbSet('companion_avatar', companion.avatar);
      } catch {
        // Ignore storage failures.
      }
      companion.avatar = 'indexeddb';
    } else if (companion.avatar === '') {
      try {
        await idbDelete('companion_avatar');
      } catch {
        // Ignore storage failures.
      }
    }
    persistSettings({ ...nextSettings, companion });
  }, []);

  useEffect(() => {
    let active = true;
    if (state.settings?.companion?.avatar === 'indexeddb') {
      idbGet('companion_avatar')
        .then((value) => {
          if (active && typeof value === 'string' && value) {
            dispatch({
              type: 'SET_SETTINGS',
              settings: { ...state.settings, companion: { ...state.settings.companion, avatar: value } },
            });
          }
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const flush = () => {
      if (settingsTimer.current) {
        clearTimeout(settingsTimer.current);
        settingsTimer.current = null;
      }
      persistSettingsWithImage(settingsRef.current);
    };
    window.addEventListener('beforeunload', flush);
    return () => {
      window.removeEventListener('beforeunload', flush);
      flush();
    };
  }, []);

  useEffect(() => {
    applyTheme(state.settings.theme);
  }, [state.settings.theme]);

  const addToast = useCallback((message, type = 'info', duration = 3200) => {
    const id = createId('toast_');
    dispatch({ type: 'ADD_TOAST', toast: { id, message, type } });
    const timer = window.setTimeout(() => {
      dispatch({ type: 'REMOVE_TOAST', id });
      toastTimers.current.delete(id);
    }, duration);
    toastTimers.current.set(id, timer);
    return id;
  }, []);

  const removeToast = useCallback((id) => {
    const timer = toastTimers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      toastTimers.current.delete(id);
    }
    dispatch({ type: 'REMOVE_TOAST', id });
  }, []);

  const cloudSyncedRef = useRef(new Map());
  const cloudTimerRef = useRef(null);

  useEffect(() => {
    if (!auth || !isFirebaseConfigured) {
      dispatch({ type: 'SET_AUTH_READY' });
      return undefined;
    }
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (cloudTimerRef.current) clearTimeout(cloudTimerRef.current);
      cloudSyncedRef.current.clear();
      if (nextUser) {
        dispatch({
          type: 'SET_USER',
          user: {
            uid: nextUser.uid,
            displayName: nextUser.displayName || '',
            email: nextUser.email || '',
            photoURL: nextUser.photoURL || '',
          },
        });
        dispatch({ type: 'SET_AUTH_READY' });
        try {
          const cloud = await fetchCloudConversations(nextUser.uid);
          cloud.forEach((conversation) => cloudSyncedRef.current.set(conversation.id, JSON.stringify(conversation)));
          const guest = loadConversations();
          dispatch({ type: 'SET_CONVERSATIONS', conversations: cloud, activeId: cloud[0]?.id || null });
          if (guest.length) {
            dispatch({ type: 'SET_MIGRATION_PROMPT', open: true, conversations: guest });
          }
        } catch {
          dispatch({ type: 'SET_CONVERSATIONS', conversations: [], activeId: null });
          addToast('Could not load cloud chats. Check your connection and Firestore rules.', 'error');
        }
      } else {
        dispatch({ type: 'SET_USER', user: null });
        dispatch({ type: 'SET_AUTH_READY' });
        dispatch({ type: 'SET_LOGIN_PROMPT', open: false });
        dispatch({ type: 'SET_MIGRATION_PROMPT', open: false, conversations: [] });
        const guest = loadConversations();
        const activeId = loadActiveId();
        dispatch({
          type: 'SET_CONVERSATIONS',
          conversations: guest,
          activeId: guest.some((item) => item.id === activeId) ? activeId : guest[0]?.id || null,
        });
      }
    });
    return () => unsubscribe();
  }, [addToast]);

  useEffect(() => {
    if (state.user) return;
    saveConversations(state.conversations);
  }, [state.conversations, state.user]);

  useEffect(() => {
    if (state.user) return;
    saveActiveId(state.activeId);
  }, [state.activeId, state.user]);

  useEffect(() => {
    if (!state.user) return undefined;
    if (cloudTimerRef.current) clearTimeout(cloudTimerRef.current);
    cloudTimerRef.current = setTimeout(async () => {
      const uid = state.user.uid;
      const currentIds = new Set(state.conversations.map((conversation) => conversation.id));
      for (const id of Array.from(cloudSyncedRef.current.keys())) {
        if (!currentIds.has(id)) {
          cloudSyncedRef.current.delete(id);
          deleteCloudConversation(uid, id).catch(() => {});
        }
      }
      for (const conversation of state.conversations) {
        const serialized = JSON.stringify(conversation);
        if (cloudSyncedRef.current.get(conversation.id) === serialized) continue;
        cloudSyncedRef.current.set(conversation.id, serialized);
        try {
          await saveCloudConversation(uid, conversation);
        } catch {
          cloudSyncedRef.current.delete(conversation.id);
        }
      }
    }, 800);
    return () => {
      if (cloudTimerRef.current) clearTimeout(cloudTimerRef.current);
    };
  }, [state.conversations, state.user]);

  useEffect(() => {
    if (!state.authReady || state.user || !isFirebaseConfigured) return;
    const totalMessages = state.conversations.reduce((sum, conversation) => sum + (conversation.messages?.length || 0), 0);
    if (totalMessages < 4) return;
    try {
      if (window.localStorage.getItem('aiden.loginReminderShown.v1')) return;
      window.localStorage.setItem('aiden.loginReminderShown.v1', '1');
    } catch {
      // Ignore storage failures.
    }
    dispatch({ type: 'SET_LOGIN_PROMPT', open: true });
  }, [state.conversations, state.user, state.authReady]);

  const openLoginPrompt = useCallback(() => dispatch({ type: 'SET_LOGIN_PROMPT', open: true }), []);
  const closeLoginPrompt = useCallback(() => dispatch({ type: 'SET_LOGIN_PROMPT', open: false }), []);

  const signInWithGoogle = useCallback(async () => {
    if (!auth || !isFirebaseConfigured) {
      addToast('Google login is not configured. Add Firebase environment variables.', 'error');
      return;
    }
    try {
      await signInWithPopup(auth, googleProvider);
      dispatch({ type: 'SET_LOGIN_PROMPT', open: false });
    } catch (error) {
      if (error?.code === 'auth/popup-closed-by-user' || error?.code === 'auth/cancelled-popup-request') return;
      addToast(error?.message || 'Google sign-in failed.', 'error');
    }
  }, [addToast]);

  const signOutUser = useCallback(async () => {
    if (!auth) return;
    try {
      await signOut(auth);
    } catch (error) {
      addToast(error?.message || 'Could not sign out.', 'error');
    }
  }, [addToast]);

  const deleteAccount = useCallback(async () => {
    if (!auth?.currentUser) return;
    try {
      await deleteAllCloudConversations(auth.currentUser.uid);
      await deleteUser(auth.currentUser);
      addToast('Account and cloud chats deleted.', 'success');
    } catch (error) {
      addToast(error?.message || 'Could not delete account. Sign in again and retry.', 'error');
    }
  }, [addToast]);

  const importGuestConversations = useCallback(async () => {
    if (!state.user) return;
    const guest = state.migrationGuestConversations;
    const existingIds = new Set(state.conversations.map((conversation) => conversation.id));
    const toAdd = guest.filter((conversation) => !existingIds.has(conversation.id));
    try {
      for (const conversation of toAdd) {
        await saveCloudConversation(state.user.uid, conversation);
      }
      const merged = [...toAdd, ...state.conversations].slice(0, 500);
      dispatch({ type: 'SET_CONVERSATIONS', conversations: merged, activeId: merged[0]?.id || null });
      saveConversations([]);
      saveActiveId(null);
      dispatch({ type: 'SET_MIGRATION_PROMPT', open: false, conversations: [] });
      addToast(
        toAdd.length ? `Imported ${toAdd.length} guest conversation${toAdd.length === 1 ? '' : 's'}.` : 'Guest chats are already in your account.',
        'success',
      );
    } catch (error) {
      addToast(error?.message || 'Could not import guest chats. They are still saved in this browser.', 'error');
    }
  }, [state.user, state.migrationGuestConversations, state.conversations, addToast]);

  const dismissMigration = useCallback(() => {
    dispatch({ type: 'SET_MIGRATION_PROMPT', open: false, conversations: [] });
  }, []);

  const saveChat = useCallback(() => {
    if (state.user) {
      addToast('Your chats are saved to your account.', 'success');
    } else {
      dispatch({ type: 'SET_LOGIN_PROMPT', open: true });
    }
  }, [state.user, addToast]);

  const stopGeneration = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const createConversation = useCallback(() => {
    const conversation = {
      id: createId('conv_'),
      title: 'New chat',
      titleEdited: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      messages: [],
    };
    return conversation;
  }, []);

  const runGeneration = useCallback(
    async (conversationId, baseMessages, assistantId) => {
      const settings = state.settings;
      const controller = new AbortController();
      abortRef.current = controller;
      const model = settings.models?.[settings.provider] || PROVIDERS[settings.provider]?.defaultModel;
      dispatch({
        type: 'SET_GENERATION',
        generation: {
          conversationId,
          messageId: assistantId,
          provider: settings.provider,
          model,
          startedAt: Date.now(),
          text: '',
        },
      });

      let accumulated = '';
      try {
        const result = await generateResponse({
          messages: baseMessages,
          settings,
          signal: controller.signal,
          stream: settings.stream !== false,
          onToken: (delta, full, meta) => {
            const safeFull =
              typeof full === 'string'
                ? full
                : full && typeof full.text === 'string'
                  ? full.text
                  : full && typeof full.content === 'string'
                    ? full.content
                    : '';
            accumulated = safeFull;
            dispatch({
              type: 'UPDATE_MESSAGE',
              conversationId,
              messageId: assistantId,
              patch: {
                content: safeFull,
                pending: true,
                provider: meta.provider,
                model: meta.model,
              },
            });
            dispatch({
              type: 'SET_GENERATION',
              generation: {
                conversationId,
                messageId: assistantId,
                provider: meta.provider,
                model: meta.model,
                startedAt: Date.now(),
                text: full,
              },
            });
          },
          onEvent: (event) => {
            if (event.type === 'provider-start') {
              dispatch({
                type: 'UPDATE_MESSAGE',
                conversationId,
                messageId: assistantId,
                patch: { provider: event.provider, model: event.model, pending: true },
              });
            }
            if (event.type === 'fallback') {
              // Provider switching stays internal; never write it into the chat.
            }
            if (event.type === 'provider-success') {
              dispatch({
                type: 'UPDATE_MESSAGE',
                conversationId,
                messageId: assistantId,
                patch: { provider: event.provider, model: event.model },
              });
              dispatch({
                type: 'SET_HEALTH',
                provider: event.provider,
                health: { status: 'ok', message: 'Connected', updatedAt: Date.now() },
              });
            }
            if (event.type === 'provider-error') {
              dispatch({
                type: 'SET_HEALTH',
                provider: event.provider,
                health: {
                  status: 'error',
                  message: event.error?.message || 'Provider error',
                  updatedAt: Date.now(),
                },
              });
            }
          },
        });

        dispatch({
          type: 'UPDATE_MESSAGE',
          conversationId,
          messageId: assistantId,
          patch: {
            content:
              (typeof result.text === 'string' ? result.text : result.text?.text || result.text?.content || '') || accumulated,
            pending: false,
            provider: result.provider,
            model: result.model,
            interrupted: false,
            error: null,
            stopped: false,
          },
        });
        dispatch({
          type: 'SET_HEALTH',
          provider: result.provider,
          health: { status: 'ok', message: 'Connected', updatedAt: Date.now() },
        });
      } catch (rawError) {
        const error = rawError?.title
          ? rawError
          : { title: 'AIDEN could not answer', message: String(rawError?.message || rawError) };
        const partial = accumulated.trim() ? accumulated : '';
        dispatch({
          type: 'UPDATE_MESSAGE',
          conversationId,
          messageId: assistantId,
          patch: {
            content: partial,
            pending: false,
            interrupted: true,
            stopped: error.kind === 'aborted',
            error: { title: error.title, message: error.message },
          },
        });
        if (error.provider) {
          dispatch({
            type: 'SET_HEALTH',
            provider: error.provider,
            health: {
              status: 'error',
              message: error.message,
              updatedAt: Date.now(),
            },
          });
        }
        dispatch({ type: 'SET_ERROR', error: { title: error.title, message: error.message } });
        addToast(error.message, 'error');
      } finally {
        abortRef.current = null;
        dispatch({ type: 'CLEAR_GENERATION' });
      }
    },
    [state.settings, addToast],
  );

  const sendMessage = useCallback(
    async (rawContent) => {
      const content = String(rawContent || '').trim();
      if (!content) return;
      if (content.length > MAX_MESSAGE_LENGTH) {
        addToast(`Messages can be up to ${MAX_MESSAGE_LENGTH} characters.`, 'error');
        return;
      }
      if (state.generation) {
        addToast('Wait for the current response to finish.', 'info');
        return;
      }

      let conversationId = state.activeId;
      let conversation = state.conversations.find((item) => item.id === conversationId);
      if (!conversation) {
        const created = createConversation();
        dispatch({ type: 'ADD_CONVERSATION', conversation: created });
        conversation = created;
        conversationId = created.id;
      }

      const userMessage = {
        id: createId('msg_'),
        role: 'user',
        content,
        createdAt: Date.now(),
      };
      const assistantMessage = {
        id: createId('msg_'),
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
        pending: true,
      };

      const isFirstUser = conversation.messages.filter((message) => message.role === 'user').length === 0;
      const title = isFirstUser && !conversation.titleEdited ? generateTitle(content) : conversation.title;

      dispatch({
        type: 'APPEND_MESSAGES',
        conversationId,
        messages: [userMessage, assistantMessage],
        title,
      });

      const apiMessages = [...conversation.messages, userMessage].map((message) => ({
        role: message.role,
        content: message.content,
      }));
      await runGeneration(conversationId, apiMessages, assistantMessage.id);
    },
    [state.activeId, state.conversations, state.generation, createConversation, runGeneration, addToast],
  );

  const regenerate = useCallback(
    async (assistantMessageId) => {
      const conversation = state.conversations.find((item) => item.id === state.activeId);
      if (!conversation || state.generation) return;
      const index = conversation.messages.findIndex((message) => message.id === assistantMessageId);
      if (index < 0) return;
      let userIndex = -1;
      for (let i = index - 1; i >= 0; i -= 1) {
        if (conversation.messages[i].role === 'user') {
          userIndex = i;
          break;
        }
      }
      if (userIndex < 0) {
        addToast('There is no user message to regenerate from.', 'error');
        return;
      }
      const userMessage = conversation.messages[userIndex];
      const assistantMessage = {
        id: createId('msg_'),
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
        pending: true,
      };
      dispatch({ type: 'TRIM_AFTER', conversationId: conversation.id, index: userIndex });
      dispatch({
        type: 'APPEND_MESSAGES',
        conversationId: conversation.id,
        messages: [assistantMessage],
      });
      const apiMessages = conversation.messages.slice(0, userIndex + 1).map((message) => ({
        role: message.role,
        content: message.content,
      }));
      await runGeneration(conversation.id, apiMessages, assistantMessage.id);
    },
    [state.activeId, state.conversations, state.generation, runGeneration, addToast],
  );

  const editAndResend = useCallback(
    async (messageId, content) => {
      const trimmed = String(content || '').trim();
      if (!trimmed) return;
      const conversation = state.conversations.find((item) => item.id === state.activeId);
      if (!conversation || state.generation) return;
      const index = conversation.messages.findIndex((message) => message.id === messageId);
      if (index < 0 || conversation.messages[index].role !== 'user') return;
      if (trimmed.length > MAX_MESSAGE_LENGTH) {
        addToast(`Messages can be up to ${MAX_MESSAGE_LENGTH} characters.`, 'error');
        return;
      }
      dispatch({
        type: 'TRIM_AFTER',
        conversationId: conversation.id,
        index,
      });
      dispatch({
        type: 'UPDATE_MESSAGE',
        conversationId: conversation.id,
        messageId,
        patch: { content: trimmed },
      });
      const assistantMessage = {
        id: createId('msg_'),
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
        pending: true,
      };
      dispatch({
        type: 'APPEND_MESSAGES',
        conversationId: conversation.id,
        messages: [assistantMessage],
      });
      const updatedMessages = conversation.messages
        .slice(0, index + 1)
        .map((message, itemIndex) =>
          itemIndex === index ? { ...message, content: trimmed } : message,
        );
      const apiMessages = updatedMessages.map((message) => ({ role: message.role, content: message.content }));
      await runGeneration(conversation.id, apiMessages, assistantMessage.id);
    },
    [state.activeId, state.conversations, state.generation, runGeneration, addToast],
  );

  const newChat = useCallback(() => {
    dispatch({ type: 'NEW_CHAT' });
  }, []);

  const selectConversation = useCallback((id) => {
    dispatch({ type: 'SET_ACTIVE', id });
  }, []);

  const renameConversation = useCallback((id, title) => {
    dispatch({ type: 'RENAME_CONVERSATION', id, title: sanitizeTitle(title) });
  }, []);

  const deleteConversation = useCallback((id) => {
    if (state.generation?.conversationId === id) stopGeneration();
    dispatch({ type: 'DELETE_CONVERSATION', id });
    addToast('Conversation deleted.', 'info');
  }, [state.generation, stopGeneration, addToast]);

  const clearAllConversations = useCallback(async () => {
    stopGeneration();
    if (state.user) {
      try {
        await deleteAllCloudConversations(state.user.uid);
        cloudSyncedRef.current.clear();
      } catch {
        addToast('Could not clear cloud conversations.', 'error');
        return;
      }
    } else {
      saveConversations([]);
      saveActiveId(null);
    }
    dispatch({ type: 'CLEAR_CONVERSATIONS' });
    addToast('All conversations cleared.', 'info');
  }, [state.user, stopGeneration, addToast]);

  const saveSettings = useCallback((next) => {
    dispatch({ type: 'SET_SETTINGS', settings: next });
  }, []);

  const setDefaultProvider = useCallback((provider) => {
    dispatch({ type: 'SET_DEFAULT_PROVIDER', provider });
  }, []);

  const testProvider = useCallback(
    async (providerId, form) => {
      try {
        const result = await testProviderConnection(providerId, {
          apiKey: form.apiKey,
          model: form.model,
        });
        dispatch({
          type: 'SET_HEALTH',
          provider: providerId,
          health: { status: 'ok', message: result.message, updatedAt: Date.now() },
        });
        addToast(result.message, 'success');
        return result;
      } catch (error) {
        dispatch({
          type: 'SET_HEALTH',
          provider: providerId,
          health: { status: 'error', message: error.message, updatedAt: Date.now() },
        });
        addToast(error.message, 'error');
        throw error;
      }
    },
    [addToast],
  );

  const exportConversations = useCallback(() => {
    const payload = buildExportPayload(state.conversations);
    downloadTextFile(`aiden-conversations-${fileTimestamp()}.json`, JSON.stringify(payload, null, 2));
    addToast('Conversations exported.', 'success');
  }, [state.conversations, addToast]);

  const importConversations = useCallback(
    async (file) => {
      const text = await file.text();
      const parsed = parseConversationFile(text);
      const conversations = parsed.conversations.map((conversation) => ({
        ...conversation,
        id: createId('conv_'),
      }));
      dispatch({ type: 'IMPORT_CONVERSATIONS', conversations });
      addToast(`Imported ${conversations.length} conversation${conversations.length === 1 ? '' : 's'}.`, 'success');
      return parsed;
    },
    [addToast],
  );

  const copyResponse = useCallback(
    async (text) => {
      const ok = await copyText(text);
      addToast(ok ? 'Copied to clipboard.' : 'Could not copy.', ok ? 'success' : 'error');
      return ok;
    },
    [addToast],
  );

  const setSidebarOpen = useCallback((open) => dispatch({ type: 'SET_SIDEBAR', open }), []);
  const setSettingsOpen = useCallback((open) => dispatch({ type: 'SET_SETTINGS_OPEN', open }), []);
  const setSearchQuery = useCallback((query) => dispatch({ type: 'SET_SEARCH', query }), []);

  const value = useMemo(
    () => ({
      ...state,
      activeConversation,
      newChat,
      selectConversation,
      renameConversation,
      deleteConversation,
      clearAllConversations,
      sendMessage,
      regenerate,
      editAndResend,
      stopGeneration,
      saveSettings,
      setDefaultProvider,
      testProvider,
      exportConversations,
      importConversations,
      copyResponse,
      addToast,
      setSidebarOpen,
      setSettingsOpen,
      setSearchQuery,
      removeToast,
      openLoginPrompt,
      closeLoginPrompt,
      signInWithGoogle,
      signOutUser,
      deleteAccount,
      importGuestConversations,
      dismissMigration,
      saveChat,
    }),
    [
      state,
      activeConversation,
      newChat,
      selectConversation,
      renameConversation,
      deleteConversation,
      clearAllConversations,
      sendMessage,
      regenerate,
      editAndResend,
      stopGeneration,
      saveSettings,
      setDefaultProvider,
      testProvider,
      exportConversations,
      importConversations,
      copyResponse,
      addToast,
      removeToast,
      setSidebarOpen,
      setSettingsOpen,
      setSearchQuery,
      openLoginPrompt,
      closeLoginPrompt,
      signInWithGoogle,
      signOutUser,
      deleteAccount,
      importGuestConversations,
      dismissMigration,
      saveChat,
    ],
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useApp() {
  const value = useContext(ChatContext);
  if (!value) throw new Error('UseApp must be used inside ChatProvider.');
  return value;
}

export { ChatContext };