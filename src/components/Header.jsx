import { useApp } from '../context/ChatContext';
import { Menu, Plus, Settings as SettingsIcon, HatGlasses } from 'lucide-react';

export default function Header() {
  const { activeConversation, newChat, setSidebarOpen, setSettingsOpen, ui, incognito, user, signInWithGoogle } = useApp();
  const title = incognito ? 'Incognito' : activeConversation?.title || 'AIDEN';

  return (
    <header className="app-header">
      <button
        type="button"
        className="icon-button"
        aria-label="Toggle sidebar"
        aria-expanded={ui.sidebarOpen}
        aria-controls="sidebar"
        onClick={() => setSidebarOpen(!ui.sidebarOpen)}
      >
        <Menu size={20} />
      </button>
      <div className="header-title">
        <h1>
          {incognito && <HatGlasses size={18} aria-hidden="true" className="header-incognito-icon" />}
          {title}
        </h1>
        <p>{incognito ? 'Temporary private session' : 'Your Personal AI Assistant'}</p>
      </div>
      <div className="header-actions">
        <button type="button" className="icon-button" aria-label="New chat" onClick={newChat}>
          <Plus size={20} />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Open settings"
          onClick={() => (user ? setSettingsOpen(true) : signInWithGoogle())}
        >
          <SettingsIcon size={20} />
        </button>
      </div>
    </header>
  );
}