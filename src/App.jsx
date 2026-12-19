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
import Toasts from './components/Toasts';

export default function App() {
  const {
    activeConversation,
    settings,
    ui,
    setSidebarOpen,
    setSettingsOpen,
  } = useApp();
  const desktop = useMediaQuery('(min-width: 769px)');
  useTheme(settings.theme);

  useEffect(() => {
    if (desktop) setSidebarOpen(true);
  }, [desktop, setSidebarOpen]);

  const hasMessages = Boolean(activeConversation?.messages?.length);

  return (
    <div className={`app-shell ${ui.sidebarOpen ? 'sidebar-open' : ''}`}>
      <Sidebar />
      {ui.sidebarOpen && !desktop && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Close sidebar"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <div className="main-shell">
        <Header />
        <section className="chat-stage" aria-label="Chat">
          {hasMessages ? <ChatWindow /> : <WelcomeScreen />}
        </section>
        <ChatInput />
      </div>
      <Settings open={ui.settingsOpen} onClose={() => setSettingsOpen(false)} />
      <Toasts />
    </div>
  );
}