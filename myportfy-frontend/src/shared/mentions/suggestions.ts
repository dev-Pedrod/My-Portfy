import { useEffect, useRef, useState } from 'react';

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
    { publicId: string; username: string; fullName: string }[]
  >('/users/suggestions', { params: { q: query } });
  return data.map((user) => ({
    id: `user-${user.publicId}`,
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

/** Estado do dropdown: busca categorias local e usuários no servidor. */
export function useTagSuggestions(providers?: TagProviders) {
  const [items, setItems] = useState<TagSuggestion[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(false);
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

  const updateFromTrigger = (found: ReturnType<typeof triggerBeforeCaret>) => {
    const next = providers ? found : null;
    setTrigger(next);
    setActiveIndex(0);
    cancelPending();
    if (!next || !providers) {
      setItems([]);
      setLoading(false);
      return;
    }
    if (next.kind === '#') {
      // Categoria é lista local: sem rede, sugestão imediata.
      setItems(categorySuggestions(providers.categories, next.query));
      setLoading(false);
      return;
    }
    // Usuário vai ao servidor: só busca 300ms depois de parar de
    // digitar; cada tecla cancela a busca anterior agendada.
    setItems([]);
    setLoading(true);
    const request = requestRef.current;
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      void (providers.fetchUsers ?? fetchUserSuggestions)(next.query)
        .then((foundUsers) => {
          if (requestRef.current === request) {
            setItems(foundUsers);
            setLoading(false);
          }
        })
        .catch(() => {
          if (requestRef.current === request) {
            setItems([]);
            setLoading(false);
          }
        });
    }, 300);
  };

  const update = (textBeforeCaret: string) => {
    updateFromTrigger(triggerBeforeCaret(textBeforeCaret));
  };

  const close = () => {
    cancelPending();
    setTrigger(null);
    setItems([]);
    setLoading(false);
  };

  /** true se a tecla foi consumida pelo dropdown. */
  const handleKey = (
    key: string,
    pick: (item: TagSuggestion) => void,
    options?: { shiftKey?: boolean },
  ): boolean => {
    if (!trigger || items.length === 0) return false;
    // Shift+Enter quebra a linha: fecha a lista e deixa o editor agir.
    if (key === 'Enter' && options?.shiftKey) {
      close();
      return false;
    }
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

  return {
    items,
    activeIndex,
    trigger,
    loading,
    update,
    updateFromTrigger,
    close,
    handleKey,
  };
}
