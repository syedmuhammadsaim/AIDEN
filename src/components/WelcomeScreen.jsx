import { useApp } from '../context/ChatContext';
import { Sparkles } from 'lucide-react';

const PROMPTS = [
  'Explain this code and find the bug',
  'Write a professional email to my client',
  'Plan a 7-day study schedule for React',
  'Translate this into Roman Urdu',
  'Help me debug a JavaScript error',
  'Create a business idea with a launch plan',
];

export default function WelcomeScreen() {
  const { sendMessage, settings } = useApp();
  const companionName = settings?.companion?.name || 'AIDEN';

  return (
    <div className="welcome-screen">
      <div className="welcome-hero">
        <img className="welcome-mark" src="/logo.svg" alt="AIDEN logo" />
        <h2>How can {companionName} help today?</h2>
        <p>
          Ask about coding, writing, research, business, math, translation and more. AIDEN can use
          Gemini first and fall back to Groq or OpenRouter when needed.
        </p>
      </div>
      <div className="prompt-grid">
        {PROMPTS.map((prompt) => (
          <button key={prompt} type="button" className="prompt-card" onClick={() => sendMessage(prompt)}>
            <Sparkles size={16} aria-hidden="true" />
            <span>{prompt}</span>
          </button>
        ))}
      </div>
    </div>
  );
}