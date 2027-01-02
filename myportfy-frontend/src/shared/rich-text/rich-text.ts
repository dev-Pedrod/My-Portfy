/**
 * Texto rico leve, sem biblioteca externa.
 *
 * Formato de armazenamento versionado: `rich:v1:<html sanitizado>`.
 * Valores sem o prefixo são texto puro legado e renderizam como
 * parágrafos, sem marcação visível — conteúdo antigo abre, salva e
 * volta igual. A sanitização roda aqui (render/edição) e de novo no
 * back-end antes de persistir.
 */
export const RICH_TEXT_PREFIX = 'rich:v1:';

const ALLOWED_TAGS = new Set([
  'P',
  'BR',
  'STRONG',
  'EM',
  'U',
  'S',
  'H3',
  'H4',
  'UL',
  'OL',
  'LI',
  'BLOCKQUOTE',
  'A',
]);

const TAG_ALIASES: Record<string, string> = {
  B: 'STRONG',
  I: 'EM',
  DIV: 'P',
  H1: 'H3',
  H2: 'H3',
  H5: 'H4',
  H6: 'H4',
};

export function isRichText(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.startsWith(RICH_TEXT_PREFIX);
}

function safeHref(href: string | null): string | null {
  if (!href) return null;
  const trimmed = href.trim();
  try {
    const url = new URL(trimmed);
    if (url.protocol === 'http:' || url.protocol === 'https:') return trimmed;
    if (url.protocol === 'mailto:' && trimmed.includes('@')) return trimmed;
  } catch {
    return null;
  }
  return null;
}

function sanitizeNode(node: Node, doc: Document): Node | null {
  if (node.nodeType === Node.TEXT_NODE) {
    return doc.createTextNode(node.textContent ?? '');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return null;
  const element = node as Element;
  const tag = TAG_ALIASES[element.tagName] ?? element.tagName;
  // Script/style/iframe e afins somem com o conteúdo junto.
  if (
    ['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'FORM'].includes(
      element.tagName,
    )
  ) {
    return null;
  }
  const children: Node[] = [];
  element.childNodes.forEach((child) => {
    const clean = sanitizeNode(child, doc);
    if (clean) children.push(clean);
  });
  if (!ALLOWED_TAGS.has(tag)) {
    const fragment = doc.createDocumentFragment();
    children.forEach((child) => fragment.appendChild(child));
    return fragment;
  }
  const clean = doc.createElement(tag.toLowerCase());
  if (tag === 'A') {
    const href = safeHref(element.getAttribute('href'));
    if (!href) {
      const fragment = doc.createDocumentFragment();
      children.forEach((child) => fragment.appendChild(child));
      return fragment;
    }
    clean.setAttribute('href', href);
    clean.setAttribute('target', '_blank');
    clean.setAttribute('rel', 'noopener noreferrer nofollow');
  }
  children.forEach((child) => clean.appendChild(child));
  return clean;
}

/** HTML seguro: só tags da whitelist, sem atributos além de href válido. */
export function sanitizeRichHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const out = document.implementation.createHTMLDocument('');
  const container = out.createElement('div');
  doc.body.childNodes.forEach((child) => {
    const clean = sanitizeNode(child, out);
    if (clean) container.appendChild(clean);
  });
  return container.innerHTML.trim();
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** Valor salvo (rico ou legado) -> HTML seguro para renderizar/editar. */
export function richTextToHtml(value: string | null | undefined): string {
  if (!value) return '';
  if (isRichText(value)) {
    return sanitizeRichHtml(value.slice(RICH_TEXT_PREFIX.length));
  }
  return value
    .split(/\n{2,}/)
    .map(
      (paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, '<br>')}</p>`,
    )
    .join('');
}

/** HTML do editor -> valor salvo versionado (vazio vira string vazia). */
export function htmlToStoredRichText(html: string): string {
  const clean = sanitizeRichHtml(html);
  const text = plainTextOfHtml(clean).trim();
  if (!text) return '';
  return RICH_TEXT_PREFIX + clean;
}

function plainTextOfHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.body.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
  doc.body.querySelectorAll('p, li, h3, h4, blockquote').forEach((block) => {
    block.append('\n');
  });
  return (doc.body.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim();
}

/** Texto puro de um valor salvo — contagem, busca, trechos e títulos. */
export function richTextPlainText(value: string | null | undefined): string {
  if (!value) return '';
  if (!isRichText(value)) return value;
  return plainTextOfHtml(value.slice(RICH_TEXT_PREFIX.length));
}
