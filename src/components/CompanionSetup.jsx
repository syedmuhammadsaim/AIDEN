import { useState, useRef } from 'react';
import { useApp } from '../context/ChatContext';
import { PERSONALITY_OPTIONS } from '../utils/constants';
import { Upload, X, Check } from 'lucide-react';

const DEFAULT_AVATARS = [
  'https://api.dicebear.com/7.x/bottts/svg?seed=Aiden',
  'https://api.dicebear.com/7.x/bottts/svg?seed=Nova',
  'https://api.dicebear.com/7.x/bottts/svg?seed=Echo',
  'https://api.dicebear.com/7.x/bottts/svg?seed=Luna',
];

export default function CompanionSetup() {
  const { settings, saveSettings, addToast } = useApp();
  const fileInputRef = useRef(null);
  const [name, setName] = useState(settings.companion?.name || '');
  const [personality, setPersonality] = useState(settings.companion?.personality || 'friendly');
  const [avatar, setAvatar] = useState(settings.companion?.avatar || '');
  const [error, setError] = useState('');

  const handleFile = (file) => {
    if (!file) return;
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setError('Please upload a JPG, PNG or WebP image.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('Image must be smaller than 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setAvatar(String(reader.result || ''));
      setError('');
    };
    reader.onerror = () => setError('Could not read the image file.');
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    const trimmed = name.trim() || 'AIDEN';
    saveSettings({
      ...settings,
      companion: {
        name: trimmed.slice(0, 40),
        personality,
        avatar,
        created: true,
      },
    });
    addToast(`${trimmed} is ready.`, 'success');
  };

  return (
    <div className="companion-setup">
      <div className="companion-setup-card">
        <h1>Create Your AI Companion</h1>
        <p className="companion-setup-subtitle">Give your personal assistant a name, face and personality.</p>

        <div className="companion-preview">
          {avatar ? (
            <img src={avatar} alt="Companion avatar" className="companion-avatar-preview" loading="lazy" decoding="async" />
          ) : (
            <img src="/logo.svg" alt="AIDEN logo" className="companion-avatar-preview companion-logo-preview" loading="eager" decoding="async" />
          )}
          <div className="companion-preview-info">
            <strong>{name.trim() || 'AIDEN'}</strong>
            <small>{PERSONALITY_OPTIONS.find((item) => item.value === personality)?.label}</small>
          </div>
        </div>

        <label>
          Companion name (second name)
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={40} placeholder="e.g. Alex, Sara, Nova" />
        </label>

        <div className="companion-avatar-section">
          <span>Profile image</span>
          <div className="companion-avatar-actions">
            <button type="button" className="ghost-button" onClick={() => fileInputRef.current?.click()}>
              <Upload size={16} /> Upload image
            </button>
            {avatar && (
              <button type="button" className="ghost-button danger" onClick={() => setAvatar('')}>
                <X size={16} /> Remove
              </button>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={(event) => handleFile(event.target.files?.[0])}
          />
          <div className="companion-default-avatars">
            {DEFAULT_AVATARS.map((item) => (
              <button
                key={item}
                type="button"
                className={`avatar-option ${avatar === item ? 'selected' : ''}`}
                onClick={() => setAvatar(item)}
                aria-label="Use default avatar"
              >
                <img src={item} alt="Default avatar" loading="lazy" decoding="async" />
                {avatar === item && <Check size={14} className="avatar-check" />}
              </button>
            ))}
          </div>
        </div>

        <label>
          Personality
          <select value={personality} onChange={(event) => setPersonality(event.target.value)}>
            {PERSONALITY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label} — {option.hint}
              </option>
            ))}
          </select>
        </label>

        {error && <p className="companion-error">{error}</p>}

        <button type="button" className="primary-button" onClick={handleSave}>
          Save and Create Companion
        </button>
      </div>
    </div>
  );
}