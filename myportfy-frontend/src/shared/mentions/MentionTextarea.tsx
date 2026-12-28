import { useEffect, useRef } from 'react';
import styled, { css } from 'styled-components';

import { imageFilesFrom } from '../ui/FileDrop/useFileDrop';
import { SuggestionList } from './SuggestionList';
import {
  useTagSuggestions,
  type TagProviders,
  type TagSuggestion,
} from './suggestions';

const TextareaWrap = styled.div<{ $bare?: boolean }>`
  position: relative;
  flex: 1;
  min-width: 0;
  textarea {
    width: 100%;
    box-sizing: border-box;
    font: inherit;
    font-size: 1.45rem;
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
            resize: none;
            overflow-y: auto;
          `
        : css`
            min-height: 4.4rem;
            padding: 1rem 1.2rem;
            border: 0.1rem solid ${theme.colors.border};
            border-radius: 1.2rem;
            color: ${theme.colors.navy};
            background: ${theme.colors.surface};
            resize: vertical;
          `}
  }
  textarea:focus {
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
`;

/** Textarea com autocomplete de @pessoa (e #categoria se houver lista). */
export function MentionTextarea({
  value,
  onValueChange,
  providers,
  bare,
  onPasteFiles,
  ...props
}: {
  value: string;
  onValueChange: (value: string) => void;
  providers: TagProviders;
  /** Sem caixa própria: para barras de composer, onde o campo cresce com o texto. */
  bare?: boolean;
  /**
   * Arquivos de imagem de uma inserção no campo (colar ou a
   * entrega do teclado do celular, #968): quem tem fluxo de anexo
   * recebe os arquivos por aqui e anexa. Sem o callback, o colar
   * segue o comportamento de sempre.
   */
  onPasteFiles?: (files: File[]) => void;
} & Omit<
  React.TextareaHTMLAttributes<HTMLTextAreaElement>,
  'value' | 'onChange'
>) {
  const suggestions = useTagSuggestions(providers);
  const ref = useRef<HTMLTextAreaElement>(null);

  // No modo bare o campo cresce com o texto até o teto do CSS;
  // passando dele, rola por dentro.
  useEffect(() => {
    const element = ref.current;
    if (!element || !bare) return;
    element.style.height = 'auto';
    element.style.height = `${element.scrollHeight}px`;
  }, [value, bare]);

  const pick = (item: TagSuggestion) => {
    const element = ref.current;
    const trigger = suggestions.trigger;
    if (!element || !trigger) return;
    const caret = element.selectionStart ?? value.length;
    const next =
      value.slice(0, trigger.start) + item.insert + value.slice(caret);
    onValueChange(next);
    suggestions.close();
    requestAnimationFrame(() => {
      element.focus();
      const position = trigger.start + item.insert.length;
      element.setSelectionRange(position, position);
    });
  };

  return (
    <TextareaWrap $bare={bare}>
      <textarea
        {...props}
        rows={bare ? (props.rows ?? 1) : props.rows}
        ref={ref}
        value={value}
        onChange={(event) => {
          onValueChange(event.target.value);
          suggestions.update(
            event.target.value.slice(0, event.target.selectionStart ?? 0),
          );
        }}
        onKeyDown={(event) => {
          if (suggestions.handleKey(event.key, pick)) {
            event.preventDefault();
          }
        }}
        onPaste={(event) => {
          if (!onPasteFiles) return;
          const files = imageFilesFrom(event.clipboardData);
          if (files.length === 0) return;
          // O campo consome o arquivo (#968): nada entra como
          // texto e o evento não sobe para um contêiner anexar o
          // mesmo arquivo de novo.
          event.preventDefault();
          event.stopPropagation();
          onPasteFiles(files);
        }}
        onBlur={() => window.setTimeout(suggestions.close, 120)}
      />
      <SuggestionList
        items={suggestions.items}
        activeIndex={suggestions.activeIndex}
        onPick={pick}
      />
    </TextareaWrap>
  );
}
