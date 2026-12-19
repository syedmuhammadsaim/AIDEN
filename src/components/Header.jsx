import { useApp } from '../context/ChatContext';
import { Menu, Plus, Settings as SettingsIcon } from 'lucide-react';

export default function Header() {
  const { activeConversation, newChat, setSidebarOpen, setSettingsOpen } = useApp();
  const title = activeConversation?.title || 'AIDEN';

  return (
    <header className="app-header">
      <button type="button" className="icon-button" aria-label="Toggle sidebar" onClick={() => setSidebarOpen(true)}>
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