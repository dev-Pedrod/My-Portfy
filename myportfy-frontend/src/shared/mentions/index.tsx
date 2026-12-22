import { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';

import { api } from '../api/client';

export type TagSuggestion = {
  id: string;
  label: string;
  sublabel?: string;
  insert: string;
};

export type TagProviders = {
  categories: { id: number; name: string }[];
  fetchUsers?: (query: string) => Promise<TagSuggestion[]>;
};

export async function fetchUserSuggestions(
  query: string,
): Promise<TagSuggestion[]> {
  const { data } = await api.get<
    { id: number; username: string; fullName: string }[]
  >('/users/suggestions', { params: { q: query } });
  return data.map((user) => ({
    id: `user-${user.id}`,
    label: `@${user.username}`,
    sublabel: user.fullName,
    insert: `@${user.username} `,
  }));
}

const normalize = (value: string) =>
  value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function categorySuggestions(
  categories: { id: number; name: string }[],
  query: string,
): TagSuggestion[] {
  const term = normalize(query);
  return categories
    .filter((category) => normalize(category.name).startsWith(term))
    .slice(0, 8)
    .map((category) => ({
      id: `category-${category.id}`,
      label: `#${category.name}`,
      sublabel: 'Categoria',
      insert: `#${category.name} `,
    }));
}

/** Gatilho #/@ imediatamente antes do cursor, ou null. */
export function triggerBeforeCaret(
  textBeforeCaret: string,
): { kind: '#' | '@'; query: string; start: number } | null {
  const match = /(^|\s)([#@])([\p{L}\p{N}._-]*)$/u.exec(textBeforeCaret);
  if (!match) return null;
  return {
    kind: match[2] as '#' | '@',
    query: match[3],
    start: textBeforeCaret.length - match[3].length - 1,
  };
}

const List = styled.ul`
  /* Absoluto sobre o conteúdo abaixo do editor (linha de imagem,
     botões do modal): em fluxo normal a lista empurrava o modal e
     ficava fora da área visível ao editar publicação com imagem.
     O Wrap do editor não tem overflow hidden, então não clipa. */
  position: absolute;
  left: 0.4rem;
  right: 0.4rem;
  top: calc(100% + 0.4rem);
  z-index: 60;
  margin: 0;
  padding: 0.4rem;
  list-style: none;
  background: #fff;
  border: 1px solid #d8dee9;
  border-radius: 14px;
  box-shadow: 0 16px 40px rgba(16, 21, 34, 0.18);
  max-height: 18rem;
  overflow: auto;
`;

const Item = styled.li<{ $active: boolean }>`
  display: flex;
  justify-content: space-between;
  gap: 1.2rem;
  min-height: 4.4rem;
  align-items: center;
  padding: 0.6rem 1rem;
  border-radius: 10px;
  cursor: pointer;
  color: #101522;
  background: ${(props) => (props.$active ? '#a0f3d0' : 'transparent')};
  strong {
    font-family: Montserrat, sans-serif;
  }
  span {
    color: #5b6478;
    font-size: 0.9em;
  }
`;

export function SuggestionList({
  items,
  activeIndex,
  onPick,
}: {
  items: TagSuggestion[];
  activeIndex: number;
  onPick: (item: TagSuggestion) => void;
}) {
  if (items.length === 0) return null;
  return (
    <List role="listbox" aria-label="Sugestões">
      {items.map((item, index) => (
        <Item
          key={item.id}
          role="option"
          aria-selected={index === activeIndex}
          $active={index === activeIndex}
          onMouseDown={(event) => {
            event.preventDefault();
            onPick(item);
          }}
        >
          <strong>{item.label}</strong>
          {item.sublabel && <span>{item.sublabel}</span>}
        </Item>
      ))}
    </List>
  );
}

/** Estado do dropdown: busca categorias local e usuários no servidor. */
export function useTagSuggestions(providers?: TagProviders) {
  const [items, setItems] = useState<TagSuggestion[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [trigger, setTrigger] =
    useState<ReturnType<typeof triggerBeforeCaret>>(null);
  const requestRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  const cancelPending = () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    // Invalida resposta em voo: só a busca mais recente pode pintar.
    requestRef.current += 1;
  };

  const update = (textBeforeCaret: string) => {
    const next = providers ? triggerBeforeCaret(textBeforeCaret) : null;
    setTrigger(next);
    setActiveIndex(0);
    cancelPending();
    if (!next || !providers) {
      setItems([]);
      return;
    }
    if (next.kind === '#') {
      // Categoria é lista local: sem rede, sugestão imediata.
      setItems(categorySuggestions(providers.categories, next.query));
      return;
    }
    // Usuário vai ao servidor: só busca 300ms depois de parar de
    // digitar; cada tecla cancela a busca anterior agendada.
    setItems([]);
    const request = requestRef.current;
    const fetchUsers = providers.fetchUsers ?? fetchUserSuggestions;
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      void fetchUsers(next.query)
        .then((found) => {
          if (requestRef.current === request) setItems(found);
        })
        .catch(() => {
          if (requestRef.current === request) setItems([]);
        });
    }, 300);
  };

  const close = () => {
    cancelPending();
    setTrigger(null);
    setItems([]);
  };

  /** true se a tecla foi consumida pelo dropdown. */
  const handleKey = (
    key: string,
    pick: (item: TagSuggestion) => void,
  ): boolean => {
    if (!trigger || items.length === 0) return false;
    if (key === 'ArrowDown') {
      setActiveIndex((current) => (current + 1) % items.length);
      return true;
    }
    if (key === 'ArrowUp') {
      setActiveIndex((current) => (current - 1 + items.length) % items.length);
      return true;
    }
    if (key === 'Enter' || key === 'Tab') {
      pick(items[activeIndex]);
      return true;
    }
    if (key === 'Escape') {
      close();
      return true;
    }
    return false;
  };

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      requestRef.current += 1;
    },
    [],
  );

  return { items, activeIndex, trigger, update, close, handleKey };
}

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
