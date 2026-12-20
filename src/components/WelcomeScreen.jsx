import { useApp } from '../context/ChatContext';
import { Sparkles, HatGlasses } from 'lucide-react';

const PROMPTS = [
  'Explain this code and find the bug',
  'Write a professional email to my client',
  'Plan a 7-day study schedule for React',
  'Translate this into Roman Urdu',
  'Help me debug a JavaScript error',
  'Create a business idea with a launch plan',
];

export default function WelcomeScreen() {
  const { sendMessage, incognito } = useApp();

  return (
    <div className="welcome-screen">
      {incognito ? (
        <div className="welcome-hero incognito-hero">
          <div className="incognito-icon-large" aria-hidden="true">
            <HatGlasses size={44} />
          </div>
          <h2>You're in Incognito Mode</h2>
          <p>Your conversations won't be saved to your AIDEN chat history or account.</p>
          <p className="incognito-disclaimer">
            However, your AI provider may process requests according to its own privacy and data retention policies.
          </p>
        </div>
      ) : (
        <div className="welcome-hero">
          <img className="welcome-mark" src="/logo.svg" alt="AIDEN logo" loading="eager" decoding="async" fetchpriority="high" />
          <h2>How can AIDEN help today?</h2>
          <p>
            Ask about coding, writing, research, business, math, translation and more. AIDEN can use
            Gemini first and fall back to Groq or OpenRouter when needed.
          </p>
        </div>
      )}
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