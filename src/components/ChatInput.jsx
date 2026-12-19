import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/ChatContext';
import { MAX_MESSAGE_LENGTH } from '../utils/constants';
import { Send, Square } from 'lucide-react';

export default function ChatInput() {
  const { sendMessage, stopGeneration, generation, incognito } = useApp();
  const [value, setValue] = useState('');
  const textareaRef = useRef(null);
  const isGenerating = Boolean(generation);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 220)}px`;
  }, [value]);

  const submit = async () => {
    if (isGenerating) return;
    const text = value.trim();
    if (!text) return;
    setValue('');
    await sendMessage(text);
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <footer className="chat-input-shell">
      <div className="chat-input">
        <textarea
          ref={textareaRef}
          value={value}
          rows={1}
          maxLength={MAX_MESSAGE_LENGTH}
          placeholder={incognito ? 'Message AIDEN in Incognito...' : 'Message AIDEN...'}
          aria-label={incognito ? 'Message AIDEN in Incognito' : 'Message AIDEN'}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={handleKeyDown}
        />
        <div className="chat-input-actions">
          <span className="char-count">{value.length}/{MAX_MESSAGE_LENGTH}</span>
          {isGenerating ? (
            <button type="button" className="icon-button send-button stop" aria-label="Stop generating" onClick={stopGeneration}>
              <Square size={18} />
            </button>
          ) : (
            <button type="button" className="icon-button send-button" aria-label="Send message" onClick={submit} disabled={!value.trim()}>
              <Send size={18} />
            </button>
          )}
        </div>
      </div>
    </footer>
  );
}