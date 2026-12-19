import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import CodeBlock from './CodeBlock';

function remarkLineBreaks() {
  return (tree) => {
    const visit = (node) => {
      if (!node || !Array.isArray(node.children)) return;
      const nextChildren = [];
      for (const child of node.children) {
        if ((child.type === 'text' || child.type === 'html') && /<br\s*\/?>/i.test(child.value)) {
          const parts = child.value.split(/<br\s*\/?>/gi);
          parts.forEach((part, index) => {
            if (part) nextChildren.push({ type: 'text', value: part });
            if (index < parts.length - 1) nextChildren.push({ type: 'break' });
          });
        } else {
          visit(child);
          nextChildren.push(child);
        }
      }
      node.children = nextChildren;
    };
    visit(tree);
  };
}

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

export default function MarkdownContent({ content }) {
  return (
    <div className="markdown-content">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkLineBreaks]}
        rehypePlugins={[rehypeHighlight]}
        components={{
          code({ inline, className, children, node }) {
            const text = extractText(children).replace(/\n$/, '');
            if (inline) {
              return <code className={className}>{text}</code>;
            }
            const nodeClasses = Array.isArray(node?.properties?.className)
              ? node.properties.className
              : [node?.properties?.className].filter(Boolean);
            const language = /language-(\w+)/.exec([className, ...nodeClasses].filter(Boolean).join(' '))?.[1] || '';
            return <CodeBlock language={language} code={text}>{children}</CodeBlock>;
          },
          a({ href, children }) {
            return (
              <a href={href} target="_blank" rel="noreferrer noopener">
                {children}
              </a>
            );
          },
        }}
      >
        {content || ''}
      </ReactMarkdown>
    </div>
  );
}
