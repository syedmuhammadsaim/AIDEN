import { useState, useRef } from 'react';
import { useApp } from '../context/ChatContext';
import { Copy, Check } from 'lucide-react';

function extractText(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number' || typeof node === 'boolean') return String(node);
  if (Array.isArray(node)) return node.map(extractText).join('');
  if (typeof node === 'object') {
    if (typeof node.text === 'string') return node.text;
    if (typeof node.value === 'string') return node.value;
    if (node.props?.children) return extractText(node.props.children);
  }
  return '';
}

export default function CodeBlock({ language, code, children }) {
  const { copyResponse } = useApp();
  const [copied, setCopied] = useState(false);
  const codeRef = useRef(null);

  const source = typeof code === 'string' && code ? code : extractText(children);

  const handleCopy = async () => {
    const ok = await copyResponse(source);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }
  };

  const handleSelectAll = () => {
    if (!codeRef.current) return;
    const range = document.createRange();
    range.selectNodeContents(codeRef.current);
    const selection = window.getSelection();
    if (!selection) return;
    selection.removeAllRanges();
    selection.addRange(range);
  };

  return (
    <div className="code-block">
      <div className="code-toolbar">
        <span>{language || 'code'}</span>
        <div className="code-toolbar-actions">
          <button type="button" className="code-action-button" onClick={handleSelectAll}>
            Select all
          </button>
          <button type="button" className="code-action-button" aria-label="Copy code" onClick={handleCopy}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span>{copied ? 'Copied!' : 'Copy'}</span>
          </button>
        </div>
      </div>
      <pre>
        <code ref={codeRef} className={language ? `language-${language}` : undefined}>
          {children != null ? children : source}
        </code>
      </pre>
    </div>
  );
}
