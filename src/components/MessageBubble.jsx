import { useState } from 'react';
import { useApp } from '../context/ChatContext';
import { formatTime } from '../utils/format';
import MarkdownContent from './MarkdownContent';
import { Copy, RotateCcw, Pencil, Check, X, AlertTriangle } from 'lucide-react';

export default function MessageBubble({ message, showTimestamp }) {
  const { regenerate, editAndResend, copyResponse, generation, settings } = useApp();
  const companionName = settings?.companion?.name || 'AIDEN';
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);
  const isUser = message.role === 'user';
  const isAssistant = message.role === 'assistant';
  const isGenerating = generation?.messageId === message.id;
  const canEdit = isUser && !message.pending && !generation;

  const saveEdit = async () => {
    await editAndResend(message.id, draft);
    setEditing(false);
  };

  return (
    <article className={`message ${isUser ? 'user' : 'assistant'} ${message.pending ? 'pending' : ''}`}>
      <div className="message-avatar" aria-hidden="true">
        {isUser ? 'You' : settings?.companion?.avatar ? (
          <img className="message-avatar-image" src={settings.companion.avatar} alt="Companion avatar" />
        ) : 'AI'}
      </div>
      <div className="message-body">
        {editing ? (
          <div className="edit-box">
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              rows={Math.min(8, Math.max(2, draft.split('\\n').length))}
            />
            <div className="edit-actions">
              <button type="button" className="primary-button small" onClick={saveEdit}>
                <Check size={14} /> Save and resend
              </button>
              <button type="button" className="ghost-button small" onClick={() => setEditing(false)}>
                <X size={14} /> Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="message-content">
            {message.pending && !message.content ? (
              <div className="typing-indicator" aria-label="AIDEN is typing">
                <span />
                <span />
                <span />
              </div>
            ) : message.pending ? (
              <div className="streaming-text">{message.content.replace(/\s+/g, ' ')}</div>
            ) : (
              <MarkdownContent content={message.content} />
            )}
          </div>
        )}

        {message.error && (
          <div className="message-error" role="alert">
            <AlertTriangle size={16} />
            <div>
              <strong>{message.error.title}</strong>
              <p>{message.error.message}</p>
            </div>
          </div>
        )}

        <div className="message-meta">
          {showTimestamp && <time dateTime={new Date(message.createdAt).toISOString()}>{formatTime(message.createdAt)}</time>}
          {isAssistant && <span className="companion-name">{companionName}</span>}
          {isAssistant && message.provider && (
            <span className="provider-badge">
              {message.provider === 'gemini' ? 'Gemini' : message.provider === 'groq' ? 'Groq' : 'OpenRouter'}
              {message.model ? ` · ${message.model}` : ''}
            </span>
          )}
          {message.stopped && <span className="stopped-badge">Stopped</span>}
          <div className="message-actions">
            {message.content && (
              <button type="button" className="icon-button small" aria-label="Copy message" onClick={() => copyResponse(message.content)}>
                <Copy size={14} />
              </button>
            )}
            {isAssistant && !message.pending && !generation && (
              <button type="button" className="icon-button small" aria-label="Regenerate response" onClick={() => regenerate(message.id)}>
                <RotateCcw size={14} />
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                className="icon-button small"
                aria-label="Edit message"
                onClick={() => {
                  setDraft(message.content);
                  setEditing(true);
                }}
              >
                <Pencil size={14} />
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}