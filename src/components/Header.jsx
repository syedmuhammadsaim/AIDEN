import { useApp } from '../context/ChatContext';
import { Menu, Plus, Settings as SettingsIcon } from 'lucide-react';

export default function Header() {
  const { activeConversation, newChat, setSidebarOpen, setSettingsOpen, ui } = useApp();
  const title = activeConversation?.title || 'AIDEN';

  return (
    <header className="app-header">
      <img className="brand-mark header-logo" src="/logo.svg" alt="AIDEN logo" />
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
        <h1>{title}</h1>
        <p>Your Personal AI Assistant</p>
      </div>
      <div className="header-actions">
        <button type="button" className="icon-button" aria-label="New chat" onClick={newChat}>
          <Plus size={20} />
        </button>
        <button type="button" className="icon-button" aria-label="Open settings" onClick={() => setSettingsOpen(true)}>
          <SettingsIcon size={20} />
        </button>
      </div>
    </header>
  );
}