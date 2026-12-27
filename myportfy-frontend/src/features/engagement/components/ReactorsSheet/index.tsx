import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FiX } from 'react-icons/fi';

import { resolveAvatarUrl } from '../../../../shared/lib/avatar';
import { ProfileLink } from '../../../../shared/ui/ProfileLink';
import { useReactors } from '../../hooks/useReactions';
import { ReactionGlyph } from '../ReactionIcon';
import * as Styled from './styles';

/**
 * "Quem reagiu" (#854): folha no celular, modal no desktop. Os
 * chips por grupo (emoji + contagem cheia, contagem desc) ficam em
 * cabeçalho fixo com fundo sólido sobre a lista; a lista de pessoas
 * do grupo selecionado pagina por cursor com infinite scroll —
 * nunca a lista inteira de uma vez. Trocar de chip recomeça a
 * lista daquele grupo. No "Todos", cada linha mostra também o
 * emoji daquela pessoa. Tocar numa pessoa abre o perfil.
 */
export const ReactorsSheet = ({
  postId,
  onClose,
}: {
  postId: string;
  onClose: () => void;
}) => {
  const [selected, setSelected] = useState<string | null>(null);
  const {
    data,
    isLoading,
    isError,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useReactors(postId, true, selected ?? undefined);
  const listRef = useRef<HTMLDivElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const firstPage = data?.pages[0];
  const groups = firstPage?.groups ?? [];
  const total = firstPage?.total ?? 0;
  const people = data?.pages.flatMap((page) => page.items) ?? [];

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    const root = listRef.current;
    if (!sentinel || !root) return;
    // Sem IntersectionObserver (ambiente de teste), a sentinela
    // simplesmente não pagina sozinha.
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
        }
      },
      { root, rootMargin: '80px' },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, people.length]);

  return createPortal(
    <Styled.Overlay onClick={onClose}>
      <Styled.Panel
        role="dialog"
        aria-modal="true"
        aria-label="Reações"
        onClick={(event) => event.stopPropagation()}
      >
        <Styled.Handle aria-hidden="true" />
        <Styled.Header>
          <h2>Reações</h2>
          <button type="button" aria-label="Fechar" onClick={onClose}>
            <FiX aria-hidden="true" size={20} />
          </button>
        </Styled.Header>
        {firstPage && (
          <Styled.Chips aria-label="Filtrar por emoji">
            <Styled.Chip
              type="button"
              $selected={selected === null}
              aria-pressed={selected === null}
              onClick={() => setSelected(null)}
            >
              Todos {total}
            </Styled.Chip>
            {groups.map((group) => (
              <Styled.Chip
                key={group.emoji}
                type="button"
                $selected={selected === group.emoji}
                aria-pressed={selected === group.emoji}
                onClick={() => setSelected(group.emoji)}
              >
                <ReactionGlyph emoji={group.emoji} size={16} /> {group.count}
              </Styled.Chip>
            ))}
          </Styled.Chips>
        )}
        <Styled.List ref={listRef}>
          {isError ? (
            <Styled.Empty>Não foi possível carregar as reações.</Styled.Empty>
          ) : isLoading ? (
            <Styled.Empty>Carregando...</Styled.Empty>
          ) : people.length === 0 ? (
            <Styled.Empty>Ninguém reagiu ainda.</Styled.Empty>
          ) : (
            <>
              {people.map((person, index) => (
                <Styled.Row
                  key={`${person.emoji}-${person.user?.publicId ?? index}`}
                >
                  <img
                    src={resolveAvatarUrl(person.user ?? undefined)}
                    alt=""
                  />
                  <Styled.Who>
                    <strong>{person.user?.fullName}</strong>
                    <span>
                      <ProfileLink username={person.user?.username}>
                        @{person.user?.username}
                      </ProfileLink>
                    </span>
                  </Styled.Who>
                  {selected === null && (
                    <ReactionGlyph emoji={person.emoji} size={18} />
                  )}
                </Styled.Row>
              ))}
              <div ref={sentinelRef} aria-hidden="true" />
              {isFetchingNextPage && (
                <Styled.LoadingMore>Carregando...</Styled.LoadingMore>
              )}
            </>
          )}
        </Styled.List>
      </Styled.Panel>
    </Styled.Overlay>,
    document.body,
  );
};
