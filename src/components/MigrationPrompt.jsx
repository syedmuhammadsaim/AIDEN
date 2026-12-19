import { useApp } from '../context/ChatContext';
import { X } from 'lucide-react';

export default function MigrationPrompt() {
  const { migrationPromptOpen, migrationGuestConversations, importGuestConversations, dismissMigration, incognito } = useApp();

  if (!migrationPromptOpen || !migrationGuestConversations.length || incognito) return null;

  const count = migrationGuestConversations.length;

  return (
    <div className="modal-backdrop" role="presentation">
      <div className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="migration-title">
        <button type="button" className="icon-button small auth-close" aria-label="Close" onClick={dismissMigration}>
          <X size={16} />
        </button>
        <h2 id="migration-title">Import your guest chats?</h2>
        <p>
          You have {count} conversation{count === 1 ? '' : 's'} saved in this browser. Import them into your Google
          account to keep them across devices.
        </p>
        <div className="auth-modal-actions">
          <button type="button" className="primary-button" onClick={importGuestConversations}>
            Import {count === 1 ? 'chat' : 'chats'}
          </button>
          <button type="button" className="ghost-button" onClick={dismissMigration}>
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
