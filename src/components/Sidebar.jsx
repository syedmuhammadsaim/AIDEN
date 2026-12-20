import { useMemo, useEffect } from 'react';
import { useApp } from '../context/ChatContext';
import { groupConversations, conversationMatches } from '../utils/conversations';
import { formatDayLabel } from '../utils/format';
import { MessageSquarePlus, Search, Trash2, X, Pencil, Check, Settings as SettingsIcon, LogOut, HatGlasses } from 'lucide-react';
import { useState } from 'react';

export default function Sidebar() {
  const {
    conversations,
    activeId,
    searchQuery,
    setSearchQuery,
    newChat,
    incognito,
    enterIncognito,
    exitIncognito,
    selectConversation,
    renameConversation,
    deleteConversation,
    clearAllConversations,
    setSidebarOpen,
    setSettingsOpen,
    user,
    signInWithGoogle,
    openLoginPrompt,
    signOutUser,
    saveChat,
  } = useApp();
  const [editingId, setEditingId] = useState(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    const handler = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const installedHandler = () => setIsInstalled(true);
    window.addEventListener('beforeinstallprompt', handler);
    window.addEventListener('appinstalled', installedHandler);
    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
      window.removeEventListener('appinstalled', installedHandler);
    };
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const visible = useMemo(
    () => conversations.filter((conversation) => conversationMatches(conversation, searchQuery)),
    [conversations, searchQuery],
  );
  const groups = useMemo(() => groupConversations(visible), [visible]);

  const startRename = (conversation) => {
    setEditingId(conversation.id);
    setDraftTitle(conversation.title);
  };

  const commitRename = (id) => {
    renameConversation(id, draftTitle);
    setEditingId(null);
  };

  return (
    <aside id="sidebar" className="sidebar" aria-label="Conversation history">
      <div className="sidebar-header">
        <div className="brand">
          <img className="brand-mark" src="/logo.svg" alt="AIDEN logo" loading="eager" decoding="async" fetchpriority="high" />
          <div>
            <strong>AIDEN</strong>
            <small>Your Personal AI Assistant</small>
          </div>
        </div>
        <button type="button" className="icon-button mobile-only" aria-label="Close sidebar" onClick={() => setSidebarOpen(false)}>
          <X size={18} />
        </button>
      </div>

      <button type="button" className="new-chat-button" onClick={newChat}>
        <MessageSquarePlus size={18} />
        {incognito ? 'New incognito chat' : 'New chat'}
      </button>

      {incognito ? (
        <div className="incognito-sidebar">
          <div className="incognito-icon-large" aria-hidden="true">
            <HatGlasses size={30} />
          </div>
          <h2>You're in Incognito Mode</h2>
          <p>Your conversations won't be saved to your AIDEN chat history or account.</p>
          <p className="incognito-disclaimer">
            However, your AI provider may process requests according to its own privacy and data retention policies.
          </p>
          <button type="button" className="ghost-button" onClick={exitIncognito}>
            Exit Incognito Mode
          </button>
        </div>
      ) : user ? (
        <>
          <label className="search-field">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              placeholder="Search chats"
              aria-label="Search conversations"
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </label>

          <div className="conversation-groups">
            {groups.length === 0 && (
              <p className="empty-history">{searchQuery ? 'No matching chats.' : 'No chats yet.'}</p>
            )}
            {groups.map((group) => (
          <section className="conversation-group" key={group.label}>
            <h2>{group.label}</h2>
            <ul>
              {group.items.map((conversation) => {
                const active = conversation.id === activeId;
                const editing = editingId === conversation.id;
                return (
                  <li key={conversation.id} className={active ? 'active' : ''}>
                    {editing ? (
                      <div className="rename-row">
                        <input
                          autoFocus
                          value={draftTitle}
                          maxLength={60}
                          aria-label="Rename conversation"
                          onChange={(event) => setDraftTitle(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') commitRename(conversation.id);
                            if (event.key === 'Escape') setEditingId(null);
                          }}
                        />
                        <button type="button" className="icon-button" aria-label="Save name" onClick={() => commitRename(conversation.id)}>
                          <Check size={16} />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="conversation-item"
                        onClick={() => selectConversation(conversation.id)}
                        onDoubleClick={() => startRename(conversation)}
                      >
                        <span className="conversation-title">{conversation.title}</span>
                        <span className="conversation-meta">{formatDayLabel(conversation.updatedAt)}</span>
                      </button>
                    )}
                    {!editing && (
                      <div className="conversation-actions">
                        <button type="button" className="icon-button" aria-label="Rename chat" onClick={() => startRename(conversation)}>
                          <Pencil size={14} />
                        </button>
                        <button type="button" className="icon-button danger" aria-label="Delete chat" onClick={() => deleteConversation(conversation.id)}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
              </section>
            ))}
          </div>
        </>
      ) : (
        <div className="guest-history-note">
          <p>Guest mode</p>
          <span>Chats are not saved. Sign in to keep your history.</span>
        </div>
      )}

      {!incognito && user && (
        <div className="sidebar-incognito-entry">
          <button type="button" className="incognito-toggle" onClick={enterIncognito}>
            <HatGlasses size={17} aria-hidden="true" />
            Open Incognito Mode
          </button>
        </div>
      )}

      {!incognito && (
        <div className="sidebar-account">
        {user ? (
          <div className="account-row">
            {user.photoURL ? (
              <img className="account-avatar" src={user.photoURL} alt={user.displayName || 'Account avatar'} referrerPolicy="no-referrer" loading="lazy" decoding="async" />
            ) : (
              <span className="account-avatar account-avatar-fallback">{user.displayName?.charAt(0)?.toUpperCase() || 'A'}</span>
            )}
            <div className="account-info">
              <strong>{user.displayName || 'Google user'}</strong>
              <small>{user.email}</small>
            </div>
            <button type="button" className="icon-button small" aria-label="Log out" onClick={signOutUser}>
              <LogOut size={15} />
            </button>
          </div>
        ) : (
          <div className="guest-actions">
            <button type="button" className="primary-button small" onClick={signInWithGoogle}>
              <span className="google-g" aria-hidden="true">G</span>
              Continue with Google
            </button>
            <button type="button" className="ghost-button small" onClick={saveChat}>
              Save chat
            </button>
          </div>
        )}
        </div>
      )}

      <div className="sidebar-footer">
        {!incognito && user && (
          <button type="button" className="text-button danger" onClick={clearAllConversations}>
            Clear all chats
          </button>
        )}
        <button
          type="button"
          className="icon-button mobile-only"
          aria-label="Open settings"
          onClick={() => {
            setSidebarOpen(false);
            if (user) setSettingsOpen(true);
            else openLoginPrompt();
          }}
        >
          <SettingsIcon size={18} />
        </button>
      </div>
    </aside>
  );
}