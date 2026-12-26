import { describe, expect, it } from 'vitest';

import {
  htmlToStoredRichText,
  richTextPlainText,
  richTextToHtml,
  sanitizeRichHtml,
} from './rich-text';

describe('rich text storage', () => {
  it('round-trips formatting through the versioned format', () => {
    const stored = htmlToStoredRichText(
      '<p>Olá <strong>mundo</strong> e <em>todos</em></p><ul><li>um</li></ul>',
    );
    expect(stored.startsWith('rich:v1:')).toBe(true);
    const html = richTextToHtml(stored);
    expect(html).toContain('<strong>mundo</strong>');
    expect(html).toContain('<em>todos</em>');
    expect(html).toContain('<li>um</li>');
    // Salvar de novo o HTML renderizado não muda o estado.
    expect(htmlToStoredRichText(html)).toBe(stored);
  });

  it('renders legacy plain text as paragraphs without visible markup', () => {
    const html = richTextToHtml(
      'Primeira linha\nsegunda\n\nNovo parágrafo <b>não é tag</b>',
    );
    expect(html).toContain('Primeira linha<br>segunda');
    expect(html).toContain('&lt;b&gt;não é tag&lt;/b&gt;');
    expect(richTextPlainText('texto puro')).toBe('texto puro');
  });

  it('empty editor content stores as empty string', () => {
    expect(htmlToStoredRichText('<p><br></p>')).toBe('');
    expect(htmlToStoredRichText('')).toBe('');
  });

  it('extracts plain text for counting and excerpts', () => {
    const stored = htmlToStoredRichText(
      '<h3>Título</h3><p>Corpo <u>sublinhado</u></p>',
    );
    expect(richTextPlainText(stored)).toBe('Título\nCorpo sublinhado');
  });
});

describe('rich text sanitization', () => {
  it('strips scripts, handlers and dangerous links', () => {
    const clean = sanitizeRichHtml(
      '<p onclick="alert(1)">oi</p><script>alert(2)</script>' +
        '<a href="javascript:alert(3)">clique</a>' +
        '<img src=x onerror="alert(4)">' +
        '<a href="https://example.com">seguro</a>',
    );
    expect(clean).not.toContain('script');
    expect(clean).not.toContain('onclick');
    expect(clean).not.toContain('onerror');
    expect(clean).not.toContain('javascript:');
    expect(clean).toContain('href="https://example.com"');
    expect(clean).toContain('rel="noopener noreferrer nofollow"');
    expect(clean).toContain('clique');
  });

  it('normalizes b/i/div and drops unknown tags keeping text', () => {
    const clean = sanitizeRichHtml(
      "<div><b>negrito</b> <span style='color:red'>cor</span></div>",
    );
    expect(clean).toContain('<strong>negrito</strong>');
    expect(clean).not.toContain('span');
    expect(clean).not.toContain('style');
    expect(clean).toContain('cor');
  });

  it('sanitizes even values that arrive already stored as rich', () => {
    const html = richTextToHtml(
      'rich:v1:<p>ok</p><iframe src="https://evil.example"></iframe>',
    );
    expect(html).toBe('<p>ok</p>');
  });
});
