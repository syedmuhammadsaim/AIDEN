import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/ChatContext';
import { PROVIDERS, PROVIDER_ORDER, THEME_OPTIONS, VERBOSITY_OPTIONS, PERSONALITY_OPTIONS } from '../utils/constants';
import { loadMemories, saveMemories } from '../utils/storage';
import { getEnvApiKey } from '../utils/env';
import { X, ShieldAlert } from 'lucide-react';

export default function Settings({ open, onClose }) {
  const {
    settings,
    saveSettings,
    setDefaultProvider,
    testProvider,
    clearAllConversations,
    exportConversations,
    importConversations,
    addToast,
    user,
    signInWithGoogle,
    signOutUser,
    deleteAccount,
    incognito,
  } = useApp();
  const [form, setForm] = useState(settings);
  const [testing, setTesting] = useState({});
  const [testResults, setTestResults] = useState({});
  const [memories, setMemories] = useState([]);
  const [newMemory, setNewMemory] = useState('');
  const [activeTab, setActiveTab] = useState('general');
  const fileInputRef = useRef(null);
  const avatarInputRef = useRef(null);

  useEffect(() => {
    if (open && user) {
      setForm(settings);
      setMemories(loadMemories());
    }
  }, [open, settings, user]);

  if (!open || !user) return null;

  const update = (patch) => setForm((current) => ({ ...current, ...patch }));
  const updateKey = (providerId, value) => {
    setForm((current) => ({ ...current, keys: { ...current.keys, [providerId]: value } }));
  };
  const updateModel = (providerId, value) => {
    setForm((current) => ({ ...current, models: { ...current.models, [providerId]: value } }));
  };

  const updateCompanion = (patch) => {
    setForm((current) => ({
      ...current,
      companion: { ...(current.companion || {}), ...patch },
    }));
  };

  const handleAvatarFile = (file) => {
    if (!file) return;
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      addToast('Please upload a JPG, PNG or WebP image.', 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      addToast('Image must be smaller than 2 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => updateCompanion({ avatar: String(reader.result || '') });
    reader.onerror = () => addToast('Could not read the image file.', 'error');
    reader.readAsDataURL(file);
  };

  const handleAddMemory = () => {
    if (!user) {
      addToast('Sign in with Google to save companion memories.', 'info');
      return;
    }
    const text = newMemory.trim();
    if (!text) return;
    const next = [...memories, { id: `mem_${Date.now()}`, text: text.slice(0, 500), createdAt: Date.now() }];
    setMemories(next);
    saveMemories(next);
    setNewMemory('');
    addToast('Memory saved.', 'success');
  };

  const handleDeleteMemory = (id) => {
    if (!user) return;
    const next = memories.filter((item) => item.id !== id);
    setMemories(next);
    saveMemories(next);
  };

  const handleClearMemories = () => {
    if (!user) return;
    if (!window.confirm('Delete all companion memories?')) return;
    setMemories([]);
    saveMemories([]);
    addToast('Memories cleared.', 'info');
  };

  const handleSave = () => {
    saveSettings(form);
    setDefaultProvider(form.provider);
    addToast('Settings saved.', 'success');
    onClose();
  };

  const handleTest = async (providerId) => {
    setTesting((current) => ({ ...current, [providerId]: true }));
    try {
      const result = await testProvider(providerId, {
        apiKey: form.keys[providerId],
        model: form.models[providerId] || PROVIDERS[providerId].defaultModel,
      });
      setTestResults((current) => ({ ...current, [providerId]: result.message }));
    } catch (error) {
      setTestResults((current) => ({ ...current, [providerId]: error.message }));
    } finally {
      setTesting((current) => ({ ...current, [providerId]: false }));
    }
  };

  const handleClear = () => {
    const message = incognito
      ? 'Clear this incognito chat? It cannot be recovered.'
      : 'Delete all conversations and local AIDEN data?';
    if (!window.confirm(message)) return;
    clearAllConversations();
    if (!incognito) addToast('All conversations cleared.', 'info');
  };

  const handleImport = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const result = await importConversations(file);
      addToast(`Imported ${result.conversations.length} conversation${result.conversations.length === 1 ? '' : 's'}.`, 'success');
    } catch (error) {
      addToast(error.message || 'Import failed.', 'error');
    } finally {
      event.target.value = '';
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Settings">
      <div className="settings-modal">
        <div className="modal-header">
          <h2>Settings</h2>
          <button type="button" className="icon-button" aria-label="Close settings" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="settings-tabs" role="tablist" aria-label="Settings sections">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'general'}
            className={`settings-tab ${activeTab === 'general' ? 'active' : ''}`}
            onClick={() => setActiveTab('general')}
          >
            General
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'memory'}
            className={`settings-tab ${activeTab === 'memory' ? 'active' : ''}`}
            onClick={() => setActiveTab('memory')}
          >
            Memory
          </button>
        </div>

        <div className="settings-body">
          {activeTab === 'general' && (
          <section className="settings-section">
            <h3>Account</h3>
            {incognito ? (
              <div className="account-settings-row">
                <div className="account-info">
                  <strong>Incognito Mode is active.</strong>
                  <small>Exit Incognito Mode to sign in or manage your account. Incognito chats are never synced to Google.</small>
                </div>
              </div>
            ) : user ? (
              <div className="account-settings-row">
                {user.photoURL ? (
                  <img className="account-avatar" src={user.photoURL} alt={user.displayName || 'Account avatar'} referrerPolicy="no-referrer" loading="lazy" decoding="async" />
                ) : (
                  <span className="account-avatar account-avatar-fallback">{user.displayName?.charAt(0)?.toUpperCase() || 'A'}</span>
                )}
                <div className="account-info">
                  <strong>{user.displayName || 'Google user'}</strong>
                  <small>{user.email}</small>
                </div>
                <button type="button" className="ghost-button small" onClick={signOutUser}>
                  Log out
                </button>
                <button
                  type="button"
                  className="ghost-button small danger"
                  onClick={() => {
                    if (window.confirm('Delete your account and all cloud conversations? This cannot be undone.')) {
                      deleteAccount();
                    }
                  }}
                >
                  Delete account
                </button>
              </div>
            ) : (
              <div className="account-settings-row">
                <div className="account-info">
                  <strong>You are using AIDEN as a guest.</strong>
                  <small>Sign in with Google to save your chats to the cloud and use them on other devices.</small>
                </div>
                <button type="button" className="primary-button small" onClick={signInWithGoogle}>
                  <span className="google-g" aria-hidden="true">G</span>
                  Continue with Google
                </button>
              </div>
            )}
          </section>
          )}

          {activeTab === 'general' && (
          <section className="settings-section">
            <h3>Provider configuration</h3>
            <div className="field-row">
              <label>
                Default provider
                <select value={form.provider} onChange={(event) => update({ provider: event.target.value })}>
                  {PROVIDER_ORDER.map((id) => (
                    <option key={id} value={id}>
                      {PROVIDERS[id].label} ({PROVIDERS[id].role})
                    </option>
                  ))}
                </select>
              </label>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={form.fallbackEnabled}
                  onChange={(event) => update({ fallbackEnabled: event.target.checked })}
                />
                Automatic fallback
              </label>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={form.rememberKeys}
                  onChange={(event) => update({ rememberKeys: event.target.checked })}
                />
                Remember API keys in this browser
              </label>
            </div>

            <div className="security-warning">
              <ShieldAlert size={18} />
              <p>
                API keys are stored in your browser only. AIDEN has no backend, so keys can be read by
                anyone with access to this browser. Do not use this on a shared device, and prefer
                environment-restricted keys.
              </p>
            </div>

            {(() => {
              const id = form.provider;
              const provider = PROVIDERS[id];
              return (
                <div className="provider-card" key={id}>
                  <div className="provider-card-header">
                    <div>
                    </div>
                    <a href={provider.keyUrl} target="_blank" rel="noreferrer noopener">
                      Get key
                    </a>
                  </div>
                  <label>
                    {provider.keyLabel}
                    <input
                      type="password"
                      value={form.keys[id] || ''}
                      placeholder={
                        settings.keys?.[id]
                          ? 'Saved key is masked'
                          : getEnvApiKey(id)
                            ? 'Loaded from .env'
                            : provider.keyPlaceholder
                      }
                      onChange={(event) => updateKey(id, event.target.value)}
                      autoComplete="off"
                    />
                  </label>
                  <label>
                    Model
                    <input
                      list={`models-${id}`}
                      value={form.models[id] || ''}
                      placeholder={provider.defaultModel}
                      onChange={(event) => updateModel(id, event.target.value)}
                    />
                    <datalist id={`models-${id}`}>
                      {provider.modelSuggestions.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </datalist>
                  </label>
                  <div className="provider-actions">
                    <button
                      type="button"
                      className="ghost-button"
                      onClick={() => handleTest(id)}
                      disabled={testing[id]}
                    >
                      {testing[id] ? 'Testing...' : 'Test connection'}
                    </button>
                    {testResults[id] && <span className="test-result">{testResults[id]}</span>}
                  </div>
                  <small className="help-text">{provider.keyHelp}</small>
                </div>
              );
            })()}
          </section>
          )}

          {activeTab === 'general' && (
          <section className="settings-section">
            <h3>Response preferences</h3>
            <div className="field-row">
              <label>
                Theme
                <select value={form.theme} onChange={(event) => update({ theme: event.target.value })}>
                  {THEME_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Verbosity
                <select value={form.verbosity} onChange={(event) => update({ verbosity: event.target.value })}>
                  {VERBOSITY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Temperature
                <input
                  type="range"
                  min="0"
                  max="2"
                  step="0.1"
                  value={form.temperature}
                  onChange={(event) => update({ temperature: Number(event.target.value) })}
                />
                <span>{Number(form.temperature).toFixed(1)}</span>
              </label>
            </div>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={form.stream}
                onChange={(event) => update({ stream: event.target.checked })}
              />
              Stream responses
            </label>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={form.showTimestamps}
                onChange={(event) => update({ showTimestamps: event.target.checked })}
              />
              Show timestamps
            </label>
            <label>
              Custom system prompt
              <textarea
                value={form.customSystemPrompt}
                onChange={(event) => update({ customSystemPrompt: event.target.value })}
                rows={6}
                placeholder="Leave empty to use the AIDEN default prompt."
              />
            </label>
          </section>
          )}

          {activeTab === 'general' && (
          <section className="settings-section">
            <h3>AI companion</h3>
            <div className="field-row">
              <label>
                Companion name
                <input
                  value={form.companion?.name || ''}
                  onChange={(event) => updateCompanion({ name: event.target.value })}
                  maxLength={40}
                  placeholder="AIDEN"
                />
              </label>
              <label>
                Personality
                <select
                  value={form.companion?.personality || 'friendly'}
                  onChange={(event) => updateCompanion({ personality: event.target.value })}
                >
                  {PERSONALITY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label} — {option.hint}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="companion-avatar-row">
              {form.companion?.avatar ? (
                <img src={form.companion.avatar} alt="Companion avatar" className="companion-avatar-small" loading="lazy" decoding="async" />
              ) : (
                <img src="/logo.svg" alt="AIDEN logo" className="companion-avatar-small" loading="lazy" decoding="async" />
              )}
              <div className="companion-avatar-actions inline">
                <button type="button" className="ghost-button" onClick={() => avatarInputRef.current?.click()}>
                  Upload image
                </button>
                {form.companion?.avatar && (
                  <button type="button" className="ghost-button danger" onClick={() => updateCompanion({ avatar: '' })}>
                    Remove
                  </button>
                )}
                <button
                  type="button"
                  className="ghost-button danger"
                  onClick={() => {
                    const next = { ...form, companion: { name: 'AIDEN', personality: 'friendly', avatar: '', created: false } };
                    setForm(next);
                    saveSettings(next);
                    addToast('Companion reset. Complete setup again.', 'info');
                  }}
                >
                  Reset companion
                </button>
              </div>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                hidden
                onChange={(event) => handleAvatarFile(event.target.files?.[0])}
              />
            </div>
          </section>
          )}

          {activeTab === 'memory' && (
          <section className="settings-section">
            <h3>Companion memory</h3>
            <div className="memory-add-row">
              <input
                value={newMemory}
                onChange={(event) => setNewMemory(event.target.value)}
                placeholder="Add a memory about the user"
                maxLength={500}
              />
              <button type="button" className="primary-button small" onClick={handleAddMemory}>
                Add
              </button>
            </div>
            <div className="memory-list">
              {memories.length === 0 && <p className="empty-history">No memories saved.</p>}
              {memories.map((item) => (
                <div className="memory-item" key={item.id}>
                  <span>{item.text}</span>
                  <button type="button" className="icon-button danger small" onClick={() => handleDeleteMemory(item.id)} aria-label="Delete memory">
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
            {memories.length > 0 && (
              <button type="button" className="ghost-button danger" onClick={handleClearMemories}>
                Clear all memories
              </button>
            )}
          </section>
          )}

          {activeTab === 'general' && (
          <section className="settings-section">
            <h3>Conversations</h3>
            {incognito ? (
              <>
                <p className="help-text">
                  Incognito chats exist only in memory. They are cleared when you exit Incognito Mode or close the browser tab. AIDEN does not export or sync them.
                </p>
                <div className="data-actions">
                  <button type="button" className="ghost-button danger" onClick={handleClear}>
                    Clear incognito chat
                  </button>
                </div>
              </>
            ) : (
              <div className="data-actions">
                <button type="button" className="ghost-button" onClick={exportConversations}>
                  Export JSON
                </button>
                <button type="button" className="ghost-button" onClick={() => fileInputRef.current?.click()}>
                  Import JSON
                </button>
                <input ref={fileInputRef} type="file" accept="application/json,.json" hidden onChange={handleImport} />
                <button type="button" className="ghost-button danger" onClick={handleClear}>
                  Clear all data
                </button>
              </div>
            )}
          </section>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="ghost-button" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="primary-button" onClick={handleSave}>
            Save settings
          </button>
        </div>
      </div>
    </div>
  );
}