/** Texto do editor até o cursor, atravessando nós/blocos. */
export function textBeforeCaret(editable: HTMLElement): string | null {
  const selection = window.getSelection();
  if (!selection?.anchorNode || !editable.contains(selection.anchorNode)) {
    return null;
  }
  const range = document.createRange();
  range.selectNodeContents(editable);
  range.setEnd(selection.anchorNode, selection.anchorOffset);
  return range.toString();
}

/** Posição (nó+offset) correspondente a um índice no texto concatenado. */
export function positionAt(editable: HTMLElement, index: number) {
  const walker = document.createTreeWalker(editable, NodeFilter.SHOW_TEXT);
  let remaining = index;
  let node = walker.nextNode() as Text | null;
  let last: Text | null = null;
  while (node) {
    last = node;
    if (remaining <= node.length) return { node, offset: remaining };
    remaining -= node.length;
    node = walker.nextNode() as Text | null;
  }
  return last ? { node: last, offset: last.length } : null;
}

/**
 * Posição do caractere que começa no índice, na mesma contagem de
 * textBeforeCaret. Quando o índice cai no fim de um nó de texto e há
 * outro depois (início de linha nova, depois de <br> ou de bloco), vale
 * o nó seguinte, onde o caractere está.
 */
export function characterPositionAt(editable: HTMLElement, index: number) {
  const walker = document.createTreeWalker(editable, NodeFilter.SHOW_TEXT);
  let remaining = index;
  let node = walker.nextNode() as Text | null;
  let last: Text | null = null;
  while (node) {
    if (remaining < node.length) return { node, offset: remaining };
    if (node.length > 0) last = node;
    remaining -= node.length;
    node = walker.nextNode() as Text | null;
  }
  return last ? { node: last, offset: last.length } : null;
}

/**
 * Texto do editor até o cursor, com um \n em cada quebra de linha
 * (<br> ou troca de bloco), e as posições dessas quebras na contagem de
 * textBeforeCaret, que não conta quebras.
 */
export function textBeforeCaretWithBreaks(
  editable: HTMLElement,
): { text: string; breaks: number[] } | null {
  const selection = window.getSelection();
  if (!selection?.anchorNode || !editable.contains(selection.anchorNode)) {
    return null;
  }
  const range = document.createRange();
  range.selectNodeContents(editable);
  range.setEnd(selection.anchorNode, selection.anchorOffset);
  const holder = document.createElement('div');
  holder.append(range.cloneContents());
  let text = '';
  const breaks: number[] = [];
  const addBreak = () => {
    breaks.push(text.length - breaks.length);
    text += '\n';
  };
  const isBlock = (el: Element) =>
    ['DIV', 'P', 'LI', 'H3', 'H4', 'BLOCKQUOTE'].includes(el.tagName);
  const walk = (node: Node) => {
    node.childNodes.forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        text += child.textContent ?? '';
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as HTMLElement;
        if (el.tagName === 'BR') {
          const placeholder =
            el.parentNode !== null &&
            el.parentNode.childNodes.length === 1 &&
            (el.parentNode.textContent ?? '') === '';
          if (!placeholder) addBreak();
          return;
        }
        if (isBlock(el) && text !== '' && !text.endsWith('\n')) addBreak();
        walk(el);
      }
    });
  };
  walk(holder);
  return { text, breaks };
}

/**
 * Destaca #categoria conhecida e @pessoa já presentes ao abrir o
 * editor. O chip é só visual: o sanitizador remove o span ao salvar,
 * preservando o texto da tag.
 */
export function decorateTags(
  html: string,
  categories: { name: string }[],
): string {
  if (!html) return html;
  const known = new Set(
    categories.map((c) =>
      c.name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(),
    ),
  );
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const walker = document.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  let node = walker.nextNode() as Text | null;
  while (node) {
    if (!node.parentElement?.closest('a')) texts.push(node);
    node = walker.nextNode() as Text | null;
  }
  const pattern = /(^|\s)([#@][\p{L}\p{N}._-]+)/gu;
  texts.forEach((text) => {
    const value = text.textContent ?? '';
    if (!/[#@]/.test(value)) return;
    const fragment = doc.createDocumentFragment();
    let last = 0;
    for (const match of value.matchAll(pattern)) {
      const tag = match[2];
      const isCategory =
        tag.startsWith('#') &&
        known.has(
          tag.slice(1).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(),
        );
      if (!isCategory && !tag.startsWith('@')) continue;
      const start = (match.index ?? 0) + match[1].length;
      fragment.append(value.slice(last, start));
      const chip = doc.createElement('span');
      chip.className = 'tag-chip';
      chip.contentEditable = 'false';
      chip.textContent = tag;
      fragment.append(chip);
      last = start + tag.length;
    }
    if (last === 0) return;
    fragment.append(value.slice(last));
    text.replaceWith(fragment);
  });
  return doc.body.innerHTML;
}
