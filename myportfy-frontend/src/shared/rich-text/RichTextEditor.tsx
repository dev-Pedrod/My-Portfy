import { useEffect, useId, useRef } from 'react';

import {
  SuggestionList,
  triggerBeforeCaret,
  useTagSuggestions,
  type TagProviders,
  type TagSuggestion,
} from '../mentions';
import { imageFilesFrom } from '../ui/FileDrop/useFileDrop';
import {
  characterPositionAt,
  decorateTags,
  positionAt,
  textBeforeCaret,
  textBeforeCaretWithBreaks,
} from './editor-dom';
import { CharCounter, Editable, Wrap } from './editor-styles';
import { EditorToolbar } from './EditorToolbar';
import {
  htmlToStoredRichText,
  richTextPlainText,
  richTextToHtml,
  sanitizeRichHtml,
} from './rich-text';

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
  /**
   * Arquivos de imagem de uma inserção no campo (colar ou a
   * entrega do teclado do celular, #968): quem tem fluxo de anexo
   * recebe os arquivos por aqui e anexa. Sem o callback, o editor
   * segue só com texto, como sempre.
   */
  onPasteFiles?: (files: File[]) => void;
  /** Sem caixa: texto direto e barrinha separada por divisão (modal). */
  variant?: 'boxed' | 'plain';
  /** Contador atual/limite no canto da área de texto (composer, #1042). */
  showCharCounter?: boolean;
};

/**
 * Editor rico leve sobre contenteditable, sem biblioteca: o bundle só
 * entra via React.lazy nas telas de edição. Atalhos nativos do
 * navegador (Ctrl/Cmd+B/I/U) funcionam; botões são alcançáveis por
 * teclado e toque sem roubar a seleção.
 */
/**
 * Gatilho de # e @ antes do cursor, contando a quebra de linha como
 * separador (#1186). O índice devolvido fica na contagem de
 * textBeforeCaret, sem as quebras, que é a usada para achar o caractere.
 */
function triggerBeforeCaretInEditor(editable: HTMLElement) {
  const result = textBeforeCaretWithBreaks(editable);
  if (result === null) return null;
  const trigger = triggerBeforeCaret(result.text);
  if (!trigger) return null;
  const shift = result.breaks.filter((at) => at < trigger.start).length;
  return { ...trigger, start: trigger.start - shift };
}

export default function RichTextEditor({
  value,
  onChange,
  ariaLabel,
  placeholder,
  maxLength,
  rows = 4,
  allowHeadings = true,
  tags,
  onPasteFiles,
  variant = 'boxed',
  showCharCounter = false,
}: Props) {
  const suggestions = useTagSuggestions(tags);
  const editableRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const listId = useId();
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
    const start = characterPositionAt(editable, tagStart);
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
    suggestions.updateFromTrigger(triggerBeforeCaretInEditor(editable));
  };

  const pickSuggestion = (item: TagSuggestion) => {
    const editable = editableRef.current;
    const selection = window.getSelection();
    const trigger = suggestions.trigger;
    if (!editable || !selection?.anchorNode || !trigger) return;
    const before = textBeforeCaret(editable);
    if (before === null) return;
    const start = characterPositionAt(editable, trigger.start);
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
    const space = document.createTextNode('\u00a0');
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

  const listOpen = Boolean(tags) && suggestions.items.length > 0;
  const toolbar = (
    <EditorToolbar
      plain={variant === 'plain'}
      allowHeadings={allowHeadings}
      run={run}
    />
  );
  return (
    <Wrap ref={wrapRef} $plain={variant === 'plain'}>
      {toolbar}
      <Editable
        ref={editableRef}
        $rows={rows}
        contentEditable
        suppressContentEditableWarning
        role={tags ? 'combobox' : 'textbox'}
        aria-multiline="true"
        aria-label={ariaLabel}
        aria-autocomplete={tags ? 'list' : undefined}
        aria-expanded={tags ? listOpen : undefined}
        aria-controls={tags && listOpen ? listId : undefined}
        aria-activedescendant={
          tags && suggestions.items.length > 0
            ? listId + '-' + suggestions.activeIndex
            : undefined
        }
        data-placeholder={placeholder ?? ''}
        onInput={emit}
        onClick={() => {
          suggestions.updateFromTrigger(
            editableRef.current
              ? triggerBeforeCaretInEditor(editableRef.current)
              : null,
          );
        }}
        onKeyDown={(event) => {
          if (
            suggestions.handleKey(event.key, pickSuggestion, {
              shiftKey: event.shiftKey,
            })
          ) {
            event.preventDefault();
          }
        }}
        onBlur={() => window.setTimeout(suggestions.close, 120)}
        onPaste={(event) => {
          event.preventDefault();
          // Inserção com arquivo (imagem colada ou GIF entregue
          // pelo teclado do celular, #968): o arquivo vai para o
          // fluxo de anexo de quem usa o editor e nada dele vira
          // texto no corpo — nem o HTML que às vezes acompanha a
          // imagem copiada. O campo consome o evento: sem subir
          // para um contêiner anexar o mesmo arquivo de novo.
          if (onPasteFiles) {
            const files = imageFilesFrom(event.clipboardData);
            if (files.length > 0) {
              event.stopPropagation();
              onPasteFiles(files);
              return;
            }
          }
          // Colar entra sanitizado: nada de HTML/script de fora.
          const html = event.clipboardData.getData('text/html');
          const text = event.clipboardData.getData('text/plain');
          if (html) {
            document.execCommand('insertHTML', false, sanitizeRichHtml(html));
          } else if (text) {
            // Aspas escapadas e fora da regex de URL: sem isso, uma URL
            // colada com " injetava atributos na âncora montada aqui.
            const escaped = text
              .replace(/&/g, '&amp;')
              .replace(/</g, '&lt;')
              .replace(/>/g, '&gt;')
              .replace(/"/g, '&quot;')
              .replace(/'/g, '&#39;');
            const linked = escaped.replace(/https?:\/\/[^\s<"']+/g, (url) => {
              const clean = url.replace(/[.,;:!?)]+$/, '');
              const tail = url.slice(clean.length);
              return `<a href="${clean}">${clean}</a>${tail}`;
            });
            if (linked !== escaped) {
              document.execCommand(
                'insertHTML',
                false,
                sanitizeRichHtml(linked.replace(/\n/g, '<br>')),
              );
            } else {
              document.execCommand('insertText', false, text);
            }
          }
          emit();
        }}
      />
      {showCharCounter && maxLength !== undefined && (
        <CharCounter aria-hidden="true">
          {richTextPlainText(value).length}/{maxLength}
        </CharCounter>
      )}
      <SuggestionList
        items={suggestions.items}
        activeIndex={suggestions.activeIndex}
        onPick={pickSuggestion}
        anchorRef={tags ? wrapRef : undefined}
        editableRef={tags ? editableRef : undefined}
        caretIndex={tags ? (suggestions.trigger?.start ?? null) : undefined}
        loading={Boolean(tags) && suggestions.loading}
        listId={listId}
        optionIdPrefix={listId}
      />
    </Wrap>
  );
}
