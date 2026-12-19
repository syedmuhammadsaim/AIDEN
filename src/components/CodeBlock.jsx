import { useState } from 'react';
import { useApp } from '../context/ChatContext';
import { Copy, Check } from 'lucide-react';

export default function CodeBlock({ language, code }) {
  const { copyResponse } = useApp();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyResponse(code);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }
  };

  return (
    <div className="code-block">
      <div className="code-toolbar">
        <span>{language || 'code'}</span>
        <button type="button" className="icon-button small" aria-label="Copy code" onClick={handleCopy}>
          {copied ? <Check size={14} /> : <Copy size={14} />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre>
        <code className={language ? `language-${language}` : undefined}>{code}</code>
      </pre>
    </div>
  );
}