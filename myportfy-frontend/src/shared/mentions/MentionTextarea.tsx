import { useRef } from 'react';
import styled from 'styled-components';

import { SuggestionList } from './SuggestionList';
import {
  useTagSuggestions,
  type TagProviders,
  type TagSuggestion,
} from './suggestions';

const TextareaWrap = styled.div`
  position: relative;
  flex: 1;
  textarea {
    width: 100%;
    box-sizing: border-box;
    min-height: 4.4rem;
    padding: 1rem 1.2rem;
    border: 1px solid #d8dee9;
    border-radius: 1.2rem;
    font: inherit;
    font-size: 1.45rem;
    color: #101522;
    background: #fff;
    resize: vertical;
  }
  textarea:focus {
    outline: 2px solid #5cebae;
    outline-offset: 1px;
  }
`;

/** Textarea com autocomplete de @pessoa (e #categoria se houver lista). */
export function MentionTextarea({
  value,
  onValueChange,
  providers,
  ...props
}: {
  value: string;
  onValueChange: (value: string) => void;
  providers: TagProviders;
} & Omit<
  React.TextareaHTMLAttributes<HTMLTextAreaElement>,
  'value' | 'onChange'
>) {
  const suggestions = useTagSuggestions(providers);
  const ref = useRef<HTMLTextAreaElement>(null);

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
    <TextareaWrap>
      <textarea
        {...props}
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
