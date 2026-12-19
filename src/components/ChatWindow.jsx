import { useEffect, useRef } from 'react';
import { useApp } from '../context/ChatContext';
import MessageBubble from './MessageBubble';
import { formatDayLabel } from '../utils/format';

export default function ChatWindow() {
  const { activeConversation, settings } = useApp();
  const messages = activeConversation?.messages || [];
  const scrollRef = useRef(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    if (typeof bottomRef.current?.scrollIntoView === 'function') {
      bottomRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages.length, messages[messages.length - 1]?.content, messages[messages.length - 1]?.pending]);

  const grouped = [];
  let lastDay = null;
  for (const message of messages) {
    const day = formatDayLabel(message.createdAt);
    if (day !== lastDay) {
      grouped.push({ type: 'divider', label: day, key: `day-${message.id}` });
      lastDay = day;
    }
    grouped.push({ type: 'message', message, key: message.id });
  }

  return (
    <div className="chat-window" ref={scrollRef}>
      <div className="message-list">
        {grouped.map((item) =>
          item.type === 'divider' ? (
            <div className="day-divider" key={item.key}>
              <span>{item.label}</span>
            </div>
          ) : (
            <MessageBubble key={item.key} message={item.message} showTimestamp={settings.showTimestamps} />
          ),
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}