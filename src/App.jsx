import { useEffect } from 'react';
import { useApp } from './context/ChatContext';
import { useMediaQuery } from './hooks/useMediaQuery';
import { useTheme } from './hooks/useTheme';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import ChatWindow from './components/ChatWindow';
import WelcomeScreen from './components/WelcomeScreen';
import ChatInput from './components/ChatInput';
import Settings from './components/Settings';
import CompanionSetup from './components/CompanionSetup';
import LoginPrompt from './components/LoginPrompt';
import MigrationPrompt from './components/MigrationPrompt';
import Toasts from './components/Toasts';
import { HatGlasses } from 'lucide-react';

export default function App() {
  const {
    activeConversation,
    settings,
    ui,
    incognito,
    exitIncognito,
    setSidebarOpen,
    setSettingsOpen,
  } = useApp();
  const desktop = useMediaQuery('(min-width: 769px)');
  useTheme(settings.theme);

  useEffect(() => {
    if (!desktop && ui.sidebarOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [desktop, ui.sidebarOpen]);

  useEffect(() => {
    if (desktop) return;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [desktop, setSidebarOpen]);

  const hasMessages = Boolean(activeConversation?.messages?.length);

  if (!settings?.companion?.created) {
    return <CompanionSetup />;
  }

  return (
    <div className={`app-shell ${ui.sidebarOpen ? 'sidebar-open' : ''} ${incognito ? 'incognito' : ''}`}>
      <Sidebar />
      {ui.sidebarOpen && !desktop && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Close sidebar"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <div className={`main-shell ${incognito ? 'incognito' : ''}`}>
        <Header />
        {incognito && (
          <div className="incognito-banner" role="status">
            <HatGlasses size={16} aria-hidden="true" />
            <span>You're in Incognito Mode. Chats are not saved.</span>
            <button type="button" className="incognito-banner-button" onClick={exitIncognito}>
              Exit
            </button>
          </div>
        )}
        <section className="chat-stage" aria-label="Chat">
          {hasMessages ? <ChatWindow /> : <WelcomeScreen />}
        </section>
        <ChatInput />
      </div>
      <Settings open={ui.settingsOpen} onClose={() => setSettingsOpen(false)} />
      <LoginPrompt />
      <MigrationPrompt />
      <Toasts />
    </div>
  );
}