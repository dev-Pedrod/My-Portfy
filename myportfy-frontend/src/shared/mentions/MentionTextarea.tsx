import { useEffect, useRef, type RefObject } from 'react';
import styled, { css } from 'styled-components';

import { imageFilesFrom } from '../ui/FileDrop/useFileDrop';
import { SuggestionList } from './SuggestionList';
import {
  useTagSuggestions,
  type TagProviders,
  type TagSuggestion,
} from './suggestions';

const Wrap = styled.div`
  position: relative;
  flex: 1;
  min-width: 0;
`;

const Field = styled.div<{ $bare?: boolean }>`
  width: 100%;
  box-sizing: border-box;
  font: inherit;
  /* 16px é o limiar do Safari iOS: campo editável abaixo disso
     ganha zoom automático ao focar (#1203). Não baixar. */
  font-size: 1.6rem;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  cursor: text;
  ${({ theme, $bare }) =>
    $bare
      ? css`
          min-height: 2.6rem;
          max-height: 12rem;
          padding: 0.5rem 0.4rem;
          border: none;
          border-radius: 0;
          color: ${theme.colors.navy};
          background: transparent;
          overflow-y: auto;
        `
      : css`
          min-height: 4.4rem;
          padding: 1rem 1.2rem;
          border: 0.1rem solid ${theme.colors.border};
          border-radius: 1.2rem;
          color: ${theme.colors.navy};
          background: ${theme.colors.surface};
        `}
  &:focus {
    ${({ theme, $bare }) =>
      $bare
        ? css`
            outline: none;
          `
        : css`
            outline: 0.2rem solid ${theme.colors.navy};
            outline-offset: 0.1rem;
          `}
  }
  &[data-empty='true']::before {
    content: attr(data-placeholder);
    color: ${({ theme }) => theme.colors.placeholder};
    pointer-events: none;
  }
`;

const BLOCK_TAGS = new Set([
  'BLOCKQUOTE',
  'DIV',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'LI',
  'OL',
  'P',
  'PRE',
  'TABLE',
  'TD',
  'TH',
  'TR',
  'UL',
]);

function isBlock(node: Node): boolean {
  return (
    node.nodeType === Node.ELEMENT_NODE &&
    BLOCK_TAGS.has((node as HTMLElement).tagName)
  );
}

/**
 * Texto puro de uma árvore do campo: nó de texto entra como está,
 * <br> e fronteira de bloco viram '\n' — o mesmo valor que um
 * <textarea> teria. Um <br> solitário num bloco sem texto é só o
 * marcador da linha vazia (quem quebra a linha é o bloco).
 */
function plainTextOf(root: HTMLElement): string {
  const state = { text: '', endsWithBlockBreak: false };
  const walk = (node: Node) => {
    node.childNodes.forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        // Navegador troca espaço de início de linha por &nbsp;:
        // o valor guardado é o texto com espaço comum.
        state.text += (child.textContent ?? '').replace(/\u00A0/g, ' ');
        state.endsWithBlockBreak = false;
        return;
      }
      if (child.nodeType !== Node.ELEMENT_NODE) return;
      const element = child as HTMLElement;
      if (element.tagName === 'BR') {
        const parent = element.parentNode;
        const placeholder =
          parent !== null &&
          parent.childNodes.length === 1 &&
          (parent.textContent ?? '') === '' &&
          (parent === root || isBlock(parent));
        if (!placeholder) {
          state.text += '\n';
          state.endsWithBlockBreak = false;
        }
        return;
      }
      if (isBlock(element)) {
        if (state.text && !state.text.endsWith('\n')) {
          state.text += '\n';
          state.endsWithBlockBreak = false;
        }
        walk(element);
        if (!state.text.endsWith('\n')) {
          state.text += '\n';
          state.endsWithBlockBreak = true;
        }
        return;
      }
      // Nó estranho (span, img, fonte...): só o texto dele conta.
      walk(element);
    });
  };
  walk(root);
  return state.endsWithBlockBreak ? state.text.slice(0, -1) : state.text;
}

/** Texto do campo até o cursor, na mesma régua do plainTextOf. */
function textBeforeCaretOf(root: HTMLElement): string | null {
  const selection = window.getSelection();
  if (!selection?.anchorNode || !root.contains(selection.anchorNode)) {
    return null;
  }
  const range = document.createRange();
  range.selectNodeContents(root);
  range.setEnd(selection.anchorNode, selection.anchorOffset);
  const holder = document.createElement('div');
  holder.append(range.cloneContents());
  return plainTextOf(holder);
}

/** Escreve o valor na forma canônica do campo: texto e <br> apenas. */
function writePlainText(root: HTMLElement, text: string) {
  root.textContent = '';
  text.split('\n').forEach((line, index) => {
    if (index > 0) root.appendChild(document.createElement('br'));
    if (line) root.appendChild(document.createTextNode(line));
  });
}

/** Nó que não é texto nem <br>: o campo normaliza para texto puro. */
function hasForeignNodes(root: HTMLElement): boolean {
  return Array.from(root.childNodes).some(
    (node) =>
      node.nodeType !== Node.TEXT_NODE &&
      (node as HTMLElement).tagName !== 'BR',
  );
}

/** Põe o cursor no deslocamento de texto puro dado (DOM canônico). */
function placeCaret(root: HTMLElement, offset: number) {
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  let remaining = offset;
  const nodes = Array.from(root.childNodes);
  for (let index = 0; index < nodes.length; index += 1) {
    const node = nodes[index];
    if (node.nodeType === Node.TEXT_NODE) {
      const length = node.textContent?.length ?? 0;
      if (remaining <= length) {
        range.setStart(node, remaining);
        range.collapse(true);
        selection.removeAllRanges();
        selection.addRange(range);
        return;
      }
      remaining -= length;
    } else if ((node as HTMLElement).tagName === 'BR') {
      if (remaining === 0) {
        range.setStart(root, index);
        range.collapse(true);
        selection.removeAllRanges();
        selection.addRange(range);
        return;
      }
      remaining -= 1;
    }
  }
  range.selectNodeContents(root);
  range.collapse(false);
  selection.removeAllRanges();
  selection.addRange(range);
}

/** Texto puro de um HTML colado sem versão em texto (só o texto conta). */
function textFromHtml(html: string): string {
  if (!html) return '';
  const holder = document.createElement('div');
  holder.innerHTML = html;
  return plainTextOf(holder);
}

type MentionTextareaProps = {
  value: string;
  onValueChange: (value: string) => void;
  providers: TagProviders;
  /** Sem caixa própria: para barras de composer, onde o campo cresce com o texto. */
  bare?: boolean;
  /**
   * Caixa que manda na largura e na posição da lista de sugestões
   * (#1215): nos composers de comentário é a caixa inteira da barra
   * (com botões e avisos), não só a área de digitação entre os
   * botões, que estreitava a lista e cortava nomes no celular.
   * Sem a prop, a lista segue a largura do próprio campo.
   */
  suggestionsAnchorRef?: RefObject<HTMLElement | null>;
  /**
   * Arquivos de imagem de uma inserção no campo (colar ou a
   * entrega do teclado do celular, #968): quem tem fluxo de anexo
   * recebe os arquivos por aqui e anexa. Sem o callback, o colar
   * segue o comportamento de sempre.
   */
  onPasteFiles?: (files: File[]) => void;
  placeholder?: string;
  maxLength?: number;
  autoFocus?: boolean;
  /** Aceito pela API antiga do textarea; o campo cresce sozinho. */
  rows?: number;
} & Omit<
  React.HTMLAttributes<HTMLDivElement>,
  'onChange' | 'defaultValue' | 'children'
>;

/**
 * Campo de comentário/resposta com autocomplete de @pessoa (e
 * #categoria se houver lista). É um contenteditable de texto puro,
 * não um <textarea>: no Chrome do Android o navegador só anuncia ao
 * teclado (Gboard) que o campo aceita imagem/GIF quando o campo
 * focado é contenteditable — num <textarea> o GIF nem sai do
 * teclado ("Não é possível inserir este conteúdo aqui", #968).
 * Por dentro ele se comporta como o textarea de antes: o valor é
 * texto puro com '\n', colar rico entra como texto puro e qualquer
 * nó estranho é normalizado na hora.
 */
export function MentionTextarea({
  value,
  onValueChange,
  providers,
  bare,
  suggestionsAnchorRef,
  onPasteFiles,
  placeholder,
  maxLength,
  autoFocus,
  rows: _rows,
  ...props
}: MentionTextareaProps) {
  const suggestions = useTagSuggestions(providers);
  const ref = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const lastEmittedRef = useRef<string | null>(null);
  const consumedRef = useRef<{ signature: string; at: number } | null>(null);
  const onPasteFilesRef = useRef(onPasteFiles);
  onPasteFilesRef.current = onPasteFiles;

  // Foco automático ao montar, como o autoFocus do <textarea>.
  useEffect(() => {
    if (autoFocus) ref.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sincroniza valor externo (abrir edição, limpar ao enviar) sem
  // atropelar a digitação: só reaplica quando muda fora do campo.
  useEffect(() => {
    const element = ref.current;
    if (!element || value === lastEmittedRef.current) return;
    const focused = document.activeElement === element;
    const caret = focused ? (textBeforeCaretOf(element)?.length ?? null) : null;
    writePlainText(element, value);
    lastEmittedRef.current = value;
    if (caret !== null) placeCaret(element, Math.min(caret, value.length));
  }, [value]);

  const emit = () => {
    const element = ref.current;
    if (!element) return;
    const caret = textBeforeCaretOf(element)?.length ?? null;
    const text = plainTextOf(element);
    if (maxLength !== undefined && text.length > maxLength) {
      // Teto do antigo maxLength: volta ao último valor válido em
      // vez de truncar no meio da digitação.
      const previous = lastEmittedRef.current ?? '';
      writePlainText(element, previous);
      placeCaret(element, Math.min(caret ?? previous.length, previous.length));
      return;
    }
    if (text === '') {
      // Sem resíduo de <br>: o placeholder lê o campo vazio.
      if (element.childNodes.length > 0) element.textContent = '';
    } else if (hasForeignNodes(element)) {
      // Enter do Chrome cria blocos, colar rico cria spans: tudo
      // vira texto e <br>, com o cursor no mesmo deslocamento.
      writePlainText(element, text);
      placeCaret(element, Math.min(caret ?? text.length, text.length));
    }
    lastEmittedRef.current = text;
    onValueChange(text);
    const before = textBeforeCaretOf(element);
    if (before !== null) suggestions.update(before);
    else suggestions.close();
  };

  const pick = (item: TagSuggestion) => {
    const element = ref.current;
    const trigger = suggestions.trigger;
    if (!element || !trigger) return;
    const caret = textBeforeCaretOf(element)?.length ?? value.length;
    const next =
      value.slice(0, trigger.start) + item.insert + value.slice(caret);
    onValueChange(next);
    suggestions.close();
    const position = trigger.start + item.insert.length;
    requestAnimationFrame(() => {
      element.focus();
      placeCaret(element, position);
    });
  };

  /**
   * A mesma inserção pode chegar por dois eventos (beforeinput e
   * paste): a assinatura dos arquivos garante anexo único.
   */
  const deliverFiles = (files: File[]) => {
    const signature = files
      .map((file) => `${file.name}:${file.size}:${file.type}`)
      .join('|');
    const now = Date.now();
    const consumed = consumedRef.current;
    if (consumed?.signature === signature && now - consumed.at < 1000) {
      return;
    }
    consumedRef.current = { signature, at: now };
    onPasteFilesRef.current?.(files);
  };

  // A entrega do teclado do celular (commitContent do Gboard) e a
  // soltura de arquivo chegam como beforeinput nativo com
  // DataTransfer — é aqui que o GIF aparece num contenteditable
  // (#968). O listener é nativo de propósito: o onBeforeInput do
  // React é sintetizado de keypress/paste e nunca carrega o
  // DataTransfer do InputEvent, então a prop não enxerga o arquivo.
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const handleBeforeInput = (event: InputEvent) => {
      if (!event.dataTransfer) return;
      const files = imageFilesFrom(event.dataTransfer);
      if (files.length === 0) return;
      // O arquivo nunca vira conteúdo: vai para o fluxo de anexo,
      // como no colar.
      event.preventDefault();
      if (onPasteFilesRef.current) deliverFiles(files);
    };
    element.addEventListener('beforeinput', handleBeforeInput);
    return () => element.removeEventListener('beforeinput', handleBeforeInput);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const insertPlainText = (text: string) => {
    const element = ref.current;
    if (!element || !text) return;
    element.focus();
    let inserted = false;
    try {
      inserted = document.execCommand('insertText', false, text);
    } catch {
      inserted = false;
    }
    // Com execCommand o navegador dispara o input e o emit roda;
    // sem ele (jsdom, navegador sem suporte), insere na mão.
    if (inserted) return;
    const selection = window.getSelection();
    if (
      !selection ||
      !selection.rangeCount ||
      !element.contains(selection.anchorNode)
    ) {
      placeCaret(element, plainTextOf(element).length);
    }
    const range = selection?.getRangeAt(0);
    if (!range) return;
    range.deleteContents();
    const fragment = document.createDocumentFragment();
    text.split('\n').forEach((line, index) => {
      if (index > 0) fragment.appendChild(document.createElement('br'));
      if (line) fragment.appendChild(document.createTextNode(line));
    });
    const lastNode = fragment.lastChild;
    range.insertNode(fragment);
    if (lastNode) {
      range.setStartAfter(lastNode);
      range.collapse(true);
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
    emit();
  };

  return (
    <Wrap ref={wrapRef}>
      <Field
        {...props}
        ref={ref}
        $bare={bare}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        data-placeholder={placeholder ?? ''}
        data-empty={value.length === 0}
        onInput={emit}
        onKeyDown={(event) => {
          if (
            suggestions.handleKey(event.key, pick, {
              shiftKey: event.shiftKey,
            })
          ) {
            event.preventDefault();
          }
        }}
        onPaste={(event) => {
          const files = imageFilesFrom(event.clipboardData);
          if (files.length > 0) {
            // O campo consome o arquivo (#968): nada entra como
            // texto e o evento não sobe para um contêiner anexar o
            // mesmo arquivo de novo.
            event.preventDefault();
            if (onPasteFiles) {
              event.stopPropagation();
              deliverFiles(files);
            }
            return;
          }
          if (typeof event.clipboardData?.getData !== 'function') return;
          const text = event.clipboardData.getData('text/plain');
          const html = text ? '' : event.clipboardData.getData('text/html');
          // Colar entra sempre como texto puro: formatação e HTML
          // de fora ficam fora, como num <textarea>.
          event.preventDefault();
          insertPlainText(text || textFromHtml(html));
        }}
        onBlur={() => window.setTimeout(suggestions.close, 120)}
      />
      <SuggestionList
        items={suggestions.items}
        activeIndex={suggestions.activeIndex}
        onPick={pick}
        belowAnchorRef={suggestionsAnchorRef ?? wrapRef}
      />
    </Wrap>
  );
}
