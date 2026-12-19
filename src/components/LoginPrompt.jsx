import { useApp } from '../context/ChatContext';
import { X } from 'lucide-react';

export default function LoginPrompt() {
  const { loginPromptOpen, closeLoginPrompt, signInWithGoogle, user, incognito } = useApp();

  if (!loginPromptOpen || user || incognito) return null;

  return (
    <div className="modal-backdrop" role="presentation">
      <div className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="login-prompt-title">
        <button type="button" className="icon-button small auth-close" aria-label="Close" onClick={closeLoginPrompt}>
          <X size={16} />
        </button>
        <h2 id="login-prompt-title">Enjoying your conversation with AIDEN?</h2>
        <p>Sign in with Google to save your chats and access them anytime.</p>
        <div className="auth-modal-actions">
          <button type="button" className="primary-button" onClick={signInWithGoogle}>
            <span className="google-g" aria-hidden="true">G</span>
            Continue with Google
          </button>
          <button type="button" className="ghost-button" onClick={closeLoginPrompt}>
            Maybe Later
          </button>
        </div>
      </div>
    </div>
  );
}
