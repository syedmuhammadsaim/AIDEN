import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import MarkdownContent from '../components/MarkdownContent';

function render(content) {
  return renderToStaticMarkup(createElement(MarkdownContent, { content }));
}

describe('MarkdownContent line breaks', () => {
  it('renders <br> as a line break instead of literal text in a table cell', () => {
    const html = render('| Week | Goal |\n| --- | --- |\n| 1-2 | Run a survey<br>Offer a test |');

    expect(html).toContain('<br');
    expect(html).not.toContain('&lt;br');
  });
});
