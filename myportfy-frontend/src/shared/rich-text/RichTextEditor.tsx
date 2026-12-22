import { useEffect, useRef } from 'react';
import styled from 'styled-components';
import {
  FaBold,
  FaItalic,
  FaListOl,
  FaListUl,
  FaUnderline,
} from 'react-icons/fa';

import {
  SuggestionList,
  useTagSuggestions,
  type TagProviders,
  type TagSuggestion,
} from '../mentions';
import {
  htmlToStoredRichText,
  richTextPlainText,
  richTextToHtml,
  sanitizeRichHtml,
} from './rich-text';

const Wrap = styled.div<{ $plain?: boolean }>`
  position: relative;
  ${(props) =>
    props.$plain
      ? 'background: transparent;'
      : `border: 1px solid #d8dee9;
  border-radius: 12px;
  background: #fff;
  &:focus-within { border-color: #5cebae; box-shadow: 0 0 0 3px rgba(92, 235, 174, 0.25); }`}
`;

const Toolbar = styled.div<{ $plain?: boolean }>`
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
  padding: 6px;
  ${(props) =>
    props.$plain
      ? 'border-top: 1px solid #edf1f5; padding: 6px 0 0;'
      : `border-bottom: 1px solid #edf1f5;
  border-radius: 12px 12px 0 0;
  background: #fcfcfc;`}
`;

const ToolButton = styled.button`
  min-width: 36px;
  min-height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: #101522;
  font: inherit;
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;
  &:hover,
  &:focus-visible {
    background: #a0f3d0;
    outline: none;
  }
`;

const Editable = styled.div<{ $rows?: number }>`
  min-height: ${(props) => (props.$rows ?? 4) * 1.45}em;
  padding: 12px;
  color: #2f2e41;
  line-height: 1.5;
  overflow-wrap: anywhere;
  outline: none;
  &:empty::before {
    content: attr(data-placeholder);
    color: #8a93a6;
    pointer-events: none;
  }
  p,
  ul,
  ol,
  blockquote {
    margin: 0 0 0.6em;
  }
  h3 {
    font-size: 1.15em;
    margin: 0.7em 0 0.35em;
  }
  h4 {
    font-size: 1.02em;
    margin: 0.7em 0 0.35em;
  }
  ul,
  ol {
    padding-left: 1.4em;
  }
  blockquote {
    border-left: 3px solid #5cebae;
    padding-left: 0.8em;
  }
  a {
    color: #0e7a4f;
  }
  .tag-chip {
    color: #0e7a4f;
    background: rgba(160, 243, 208, 0.55);
    border-radius: 6px;
    padding: 0 4px;
    font-weight: 600;
    white-space: nowrap;
  }
`;

/** Texto do editor até o cursor, atravessando nós/blocos. */
function textBeforeCaret(editable: HTMLElement): string | null {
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
function positionAt(editable: HTMLElement, index: number) {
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
 * Destaca #categoria conhecida e @pessoa já presentes ao abrir o
 * editor. O chip é só visual: o sanitizador remove o span ao salvar,
 * preservando o texto da tag.
 */
function decorateTags(html: string, categories: { name: string }[]): string {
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

type Props = {
  value: string;
  onChange: (storedValue: string) => void;
  ariaLabel: string;
  placeholder?: string;
  /** Limite de caracteres de texto puro (formatação não conta). */
  maxLength?: number;
  rows?: number;
  /** Títulos fazem sentido no corpo da publicação/bio, não em item curto. */
  allowHeadings?: boolean;
  /** Autocomplete de #categoria e @pessoa enquanto digita. */
  tags?: TagProviders;
  /** Sem caixa: texto direto e barrinha separada por divisão (modal). */
  variant?: 'boxed' | 'plain';
};

/**
 * Editor rico leve sobre contenteditable, sem biblioteca: o bundle só
 * entra via React.lazy nas telas de edição. Atalhos nativos do
 * navegador (Ctrl/Cmd+B/I/U) funcionam; botões são alcançáveis por
 * teclado e toque sem roubar a seleção.
 */
export default function RichTextEditor({
  value,
  onChange,
  ariaLabel,
  placeholder,
  maxLength,
  rows = 4,
  allowHeadings = true,
  tags,
  variant = 'boxed',
}: Props) {
  const suggestions = useTagSuggestions(tags);
  const editableRef = useRef<HTMLDivElement>(null);
  const lastEmittedRef = useRef<string | null>(null);
  const decoratedWithRef = useRef<string>('');
  const categoriesKey = (tags?.categories ?? [])
    .map((category) => category.name)
    .join('|');

  // Sincroniza valor externo (abrir, descartar, trocar de item) sem
  // atropelar a digitação: só reaplica quando muda fora do editor.
  // Se as categorias chegarem depois de abrir (busca assíncrona),
  // redecora para a hashtag conhecida virar chip sem reabrir.
  useEffect(() => {
    const editable = editableRef.current;
    if (!editable) return;
    const externalChange = value !== lastEmittedRef.current;
    const categoriesArrived =
      !externalChange &&
      categoriesKey !== decoratedWithRef.current &&
      document.activeElement !== editable;
    if (!externalChange && !categoriesArrived) return;
    editable.innerHTML = decorateTags(
      richTextToHtml(value),
      tags?.categories ?? [],
    );
    lastEmittedRef.current = value;
    decoratedWithRef.current = categoriesKey;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, categoriesKey]);

  /**
   * Tag digitada por extenso e fechada com espaço vira chip na hora
   * (#Geral conhecida ou @pessoa), sem esperar selecionar sugestão
   * nem reabrir o editor. Chip é só visual, texto salvo não muda.
   */
  const decorateCompletedTag = () => {
    const editable = editableRef.current;
    const selection = window.getSelection();
    if (!editable || !selection?.anchorNode) return;
    const before = textBeforeCaret(editable);
    if (before === null) return;
    const match = /(^|\s)([#@][\p{L}\p{N}._-]+)(\s)$/u.exec(before);
    if (!match) return;
    const tag = match[2];
    if (tag.startsWith('#')) {
      const known = (tags?.categories ?? []).some(
        (category) =>
          category.name
            .normalize('NFD')
            .replace(/\p{M}/gu, '')
            .toLowerCase() ===
          tag.slice(1).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(),
      );
      if (!known) return;
    }
    const tagStart = before.length - tag.length - 1;
    const start = positionAt(editable, tagStart);
    const end = positionAt(editable, tagStart + tag.length);
    if (!start || !end) return;
    if (start.node.parentElement?.closest('.tag-chip')) return;
    const range = document.createRange();
    range.setStart(start.node, start.offset);
    range.setEnd(end.node, end.offset);
    range.deleteContents();
    const chip = document.createElement('span');
    chip.className = 'tag-chip';
    chip.contentEditable = 'false';
    chip.textContent = tag;
    range.insertNode(chip);
    // Cursor volta para depois do espaço que fechou a tag.
    const caret = positionAt(editable, before.length);
    if (caret) {
      const next = document.createRange();
      next.setStart(caret.node, caret.offset);
      next.collapse(true);
      selection.removeAllRanges();
      selection.addRange(next);
    }
  };

  /**
   * URL digitada e fechada com espaço/enter vira link sozinha (sem
   * botão nem janela de link). Só http(s); o sanitizador mantém o
   * href ao salvar.
   */
  const linkifyCompletedUrl = () => {
    const editable = editableRef.current;
    const selection = window.getSelection();
    if (!editable || !selection?.anchorNode) return;
    const before = textBeforeCaret(editable);
    if (before === null) return;
    const match = /(^|\s)(https?:\/\/[^\s<]+?)([\s])$/.exec(before);
    if (!match) return;
    const url = match[2].replace(/[.,;:!?)]+$/, '');
    if (!url) return;
    const startIndex = before.length - match[3].length - match[2].length;
    const start = positionAt(editable, startIndex);
    const end = positionAt(editable, startIndex + url.length);
    if (!start || !end) return;
    if (start.node.parentElement?.closest('a')) return;
    const range = document.createRange();
    range.setStart(start.node, start.offset);
    range.setEnd(end.node, end.offset);
    range.deleteContents();
    const anchorEl = document.createElement('a');
    anchorEl.href = url;
    anchorEl.textContent = url;
    range.insertNode(anchorEl);
    const caret = positionAt(editable, before.length);
    if (caret) {
      const next = document.createRange();
      next.setStart(caret.node, caret.offset);
      next.collapse(true);
      selection.removeAllRanges();
      selection.addRange(next);
    }
    // Reemite já com o link no HTML salvo.
    const stored = htmlToStoredRichText(editable.innerHTML);
    lastEmittedRef.current = stored;
    onChange(stored);
  };

  const emit = () => {
    const editable = editableRef.current;
    if (!editable) return;
    const stored = htmlToStoredRichText(editable.innerHTML);
    if (maxLength && richTextPlainText(stored).length > maxLength) {
      // Volta ao último estado válido em vez de truncar no meio da tag.
      editable.innerHTML = decorateTags(
        richTextToHtml(lastEmittedRef.current ?? ''),
        tags?.categories ?? [],
      );
      return;
    }
    lastEmittedRef.current = stored;
    onChange(stored);
    linkifyCompletedUrl();
    decorateCompletedTag();
    const before = textBeforeCaret(editable);
    if (before !== null) suggestions.update(before);
    else suggestions.close();
  };

  const pickSuggestion = (item: TagSuggestion) => {
    const editable = editableRef.current;
    const selection = window.getSelection();
    const trigger = suggestions.trigger;
    if (!editable || !selection?.anchorNode || !trigger) return;
    const before = textBeforeCaret(editable);
    if (before === null) return;
    const start = positionAt(editable, trigger.start);
    const end = positionAt(editable, before.length);
    if (!start || !end) return;
    const range = document.createRange();
    range.setStart(start.node, start.offset);
    range.setEnd(end.node, end.offset);
    range.deleteContents();
    const chip = document.createElement('span');
    chip.className = 'tag-chip';
    chip.contentEditable = 'false';
    chip.textContent = item.insert.trim();
    const space = document.createTextNode(' ');
    range.insertNode(space);
    range.insertNode(chip);
    range.setStartAfter(space);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
    editable.focus();
    suggestions.close();
    emit();
  };

  const run = (command: string, argument?: string) => {
    editableRef.current?.focus();
    document.execCommand(command, false, argument);
    emit();
  };

  const tool = (
    label: string,
    action: () => void,
    children: React.ReactNode,
  ) => (
    <ToolButton
      type="button"
      aria-label={label}
      title={label}
      onMouseDown={(event) => event.preventDefault()}
      onClick={action}
    >
      {children}
    </ToolButton>
  );

  const toolbar = (
    <Toolbar
      $plain={variant === 'plain'}
      role="toolbar"
      aria-label="Formatação"
    >
      {tool('Negrito', () => run('bold'), <FaBold aria-hidden="true" />)}
      {tool('Itálico', () => run('italic'), <FaItalic aria-hidden="true" />)}
      {tool(
        'Sublinhado',
        () => run('underline'),
        <FaUnderline aria-hidden="true" />,
      )}
      {allowHeadings && tool('Título', () => run('formatBlock', 'h3'), 'H')}
      {allowHeadings && tool('Parágrafo', () => run('formatBlock', 'p'), 'P')}
      {tool(
        'Lista com marcadores',
        () => run('insertUnorderedList'),
        <FaListUl aria-hidden="true" />,
      )}
      {tool(
        'Lista numerada',
        () => run('insertOrderedList'),
        <FaListOl aria-hidden="true" />,
      )}
    </Toolbar>
  );
  return (
    <Wrap $plain={variant === 'plain'}>
      {variant !== 'plain' && toolbar}
      <Editable
        ref={editableRef}
        $rows={rows}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label={ariaLabel}
        data-placeholder={placeholder ?? ''}
        onInput={emit}
        onClick={() => {
          const before = editableRef.current
            ? textBeforeCaret(editableRef.current)
            : null;
          if (before !== null) suggestions.update(before);
        }}
        onKeyDown={(event) => {
          if (suggestions.handleKey(event.key, pickSuggestion)) {
            event.preventDefault();
          }
        }}
        onBlur={() => window.setTimeout(suggestions.close, 120)}
        onPaste={(event) => {
          // Colar entra sanitizado: nada de HTML/script de fora.
          event.preventDefault();
          const html = event.clipboardData.getData('text/html');
          const text = event.clipboardData.getData('text/plain');
          if (html) {
            document.execCommand('insertHTML', false, sanitizeRichHtml(html));
          } else if (text) {
            const escaped = text
              .replace(/&/g, '&amp;')
              .replace(/</g, '&lt;')
              .replace(/>/g, '&gt;');
            const linked = escaped.replace(/https?:\/\/[^\s<]+/g, (url) => {
              const clean = url.replace(/[.,;:!?)]+$/, '');
              const tail = url.slice(clean.length);
              return `<a href="${clean}">${clean}</a>${tail}`;
            });
            if (linked !== escaped) {
              document.execCommand(
                'insertHTML',
                false,
                linked.replace(/\n/g, '<br>'),
              );
            } else {
              document.execCommand('insertText', false, text);
            }
          }
          emit();
        }}
      />
      {variant === 'plain' && toolbar}
      <SuggestionList
        items={suggestions.items}
        activeIndex={suggestions.activeIndex}
        onPick={pickSuggestion}
      />
    </Wrap>
  );
}
