import { useEffect, useRef } from "react";
import styled from "styled-components";
import {
  FaBold,
  FaItalic,
  FaLink,
  FaListOl,
  FaListUl,
  FaUnderline,
} from "react-icons/fa";

import {
  SuggestionList,
  useTagSuggestions,
  type TagProviders,
  type TagSuggestion,
} from "../mentions";
import {
  htmlToStoredRichText,
  richTextPlainText,
  richTextToHtml,
  sanitizeRichHtml,
} from "./rich-text";

const Wrap = styled.div`
  position: relative;
  border: 1px solid #d8dee9;
  border-radius: 12px;
  background: #fff;
  overflow: hidden;
  &:focus-within { border-color: #5cebae; box-shadow: 0 0 0 3px rgba(92, 235, 174, 0.25); }
`;

const Toolbar = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
  padding: 6px;
  border-bottom: 1px solid #edf1f5;
  background: #fcfcfc;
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
  &:hover, &:focus-visible { background: #a0f3d0; outline: none; }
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
  p, ul, ol, blockquote { margin: 0 0 0.6em; }
  h3 { font-size: 1.15em; margin: 0.7em 0 0.35em; }
  h4 { font-size: 1.02em; margin: 0.7em 0 0.35em; }
  ul, ol { padding-left: 1.4em; }
  blockquote { border-left: 3px solid #5cebae; padding-left: 0.8em; }
  a { color: #0e7a4f; }
`;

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
}: Props) {
  const suggestions = useTagSuggestions(tags);
  const editableRef = useRef<HTMLDivElement>(null);
  const lastEmittedRef = useRef<string | null>(null);

  // Sincroniza valor externo (abrir, descartar, trocar de item) sem
  // atropelar a digitação: só reaplica quando muda fora do editor.
  useEffect(() => {
    const editable = editableRef.current;
    if (!editable || value === lastEmittedRef.current) return;
    editable.innerHTML = richTextToHtml(value);
    lastEmittedRef.current = value;
  }, [value]);

  const emit = () => {
    const editable = editableRef.current;
    if (!editable) return;
    const stored = htmlToStoredRichText(editable.innerHTML);
    if (maxLength && richTextPlainText(stored).length > maxLength) {
      // Volta ao último estado válido em vez de truncar no meio da tag.
      editable.innerHTML = richTextToHtml(lastEmittedRef.current ?? "");
      return;
    }
    lastEmittedRef.current = stored;
    onChange(stored);
    const selection = window.getSelection();
    if (selection?.anchorNode?.nodeType === Node.TEXT_NODE) {
      suggestions.update(
        (selection.anchorNode.textContent ?? "").slice(
          0,
          selection.anchorOffset,
        ),
      );
    }
  };

  const pickSuggestion = (item: TagSuggestion) => {
    const selection = window.getSelection();
    const trigger = suggestions.trigger;
    if (!selection?.anchorNode || !trigger) return;
    const range = document.createRange();
    range.setStart(selection.anchorNode, trigger.start);
    range.setEnd(selection.anchorNode, selection.anchorOffset);
    range.deleteContents();
    const text = document.createTextNode(item.insert);
    range.insertNode(text);
    range.setStartAfter(text);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
    suggestions.close();
    emit();
  };

  const run = (command: string, argument?: string) => {
    editableRef.current?.focus();
    document.execCommand(command, false, argument);
    emit();
  };

  const addLink = () => {
    const url = window.prompt("URL do link (https://...)");
    if (!url) return;
    const trimmed = url.trim();
    if (!/^https?:\/\/\S+$|^mailto:\S+@\S+$/.test(trimmed)) return;
    run("createLink", trimmed);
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

  return (
    <Wrap>
      <Toolbar role="toolbar" aria-label="Formatação">
        {tool("Negrito", () => run("bold"), <FaBold aria-hidden="true" />)}
        {tool("Itálico", () => run("italic"), <FaItalic aria-hidden="true" />)}
        {tool("Sublinhado", () => run("underline"), <FaUnderline aria-hidden="true" />)}
        {allowHeadings &&
          tool("Título", () => run("formatBlock", "h3"), "H")}
        {allowHeadings &&
          tool("Parágrafo", () => run("formatBlock", "p"), "P")}
        {tool("Lista com marcadores", () => run("insertUnorderedList"), <FaListUl aria-hidden="true" />)}
        {tool("Lista numerada", () => run("insertOrderedList"), <FaListOl aria-hidden="true" />)}
        {tool("Adicionar link", addLink, <FaLink aria-hidden="true" />)}
      </Toolbar>
      <Editable
        ref={editableRef}
        $rows={rows}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label={ariaLabel}
        data-placeholder={placeholder ?? ""}
        onInput={emit}
        onKeyDown={(event) => {
          if (suggestions.handleKey(event.key, pickSuggestion)) {
            event.preventDefault();
          }
        }}
        onBlur={() => window.setTimeout(suggestions.close, 120)}
        onPaste={(event) => {
          // Colar entra sanitizado: nada de HTML/script de fora.
          event.preventDefault();
          const html = event.clipboardData.getData("text/html");
          const text = event.clipboardData.getData("text/plain");
          if (html) {
            document.execCommand("insertHTML", false, sanitizeRichHtml(html));
          } else if (text) {
            document.execCommand("insertText", false, text);
          }
          emit();
        }}
      />
      <SuggestionList
        items={suggestions.items}
        activeIndex={suggestions.activeIndex}
        onPick={pickSuggestion}
      />
    </Wrap>
  );
}
