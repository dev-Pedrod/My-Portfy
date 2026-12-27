import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FiX } from 'react-icons/fi';

import { useAvatarResolver } from '../../../../shared/ui/useAvatarResolver';
import { ProfileLink } from '../../../../shared/ui/ProfileLink';
import { ReactorListSkeleton } from '../../../../shared/ui/Skeleton';
import {
  usePrefetchReactorGroups,
  useReactors,
} from '../../hooks/useReactions';
import { ReactionGlyph } from '../ReactionIcon';
import * as Styled from './styles';

/**
 * "Quem reagiu" (#854): folha no celular, modal no desktop. Os
 * chips por grupo (emoji + contagem cheia, contagem desc) ficam em
 * cabeçalho fixo com fundo sólido sobre a lista; a lista de pessoas
 * do grupo selecionado pagina por cursor com infinite scroll —
 * nunca a lista inteira de uma vez. Cada linha mostra o emoji
 * daquela pessoa. Tocar numa pessoa abre o perfil.
 *
 * Performance percebida (#894): a primeira abertura mostra o
 * skeleton da lista; trocar de chip mantém a lista anterior
 * visível (esmaecida) enquanto a página do grupo chega, sem voltar
 * ao "Carregando..."; ao abrir, a primeira página dos 3 grupos
 * mais reagidos é pré-buscada em segundo plano; e quando a lista
 * "Todos" já carregou até o fim (sem próximo cursor), o chip
 * filtra em memória, sem rede — com a lista incompleta, o filtro
 * segue no servidor, que filtra antes de paginar.
 *
 * Placeholder honesto (#907): enquanto a página do grupo não
 * chega, as linhas em tela são as do grupo anterior — por isso a
 * lista esmaecida não aceita clique (pointer-events: none) e o
 * glifo de cada linha segue visível, mostrando com o que cada
 * pessoa de fato reagiu, e não o emoji do chip ativo.
 */
export const ReactorsSheet = ({
  postId,
  onClose,
}: {
  postId: string;
  onClose: () => void;
}) => {
  const [selected, setSelected] = useState<string | null>(null);
  const avatarUrl = useAvatarResolver();
  const listRef = useRef<HTMLDivElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // A lista "Todos" alimenta os chips e é a base do filtro local.
  const all = useReactors(postId, true);
  const firstPage = all.data?.pages[0];
  const groups = firstPage?.groups ?? [];
  const total = firstPage?.total ?? 0;
  const allPeople = all.data?.pages.flatMap((page) => page.items) ?? [];
  // Completa de verdade: carregou e o servidor não tem próximo
  // cursor — só nesse caso o filtro em memória está provado certo.
  const allComplete = all.data !== undefined && !all.hasNextPage;

  const filterLocally = selected !== null && allComplete;
  const filtered = useReactors(
    postId,
    selected !== null && !filterLocally,
    selected ?? undefined,
  );

  // Com a lista completa o filtro é local e a pré-busca nem dispara.
  usePrefetchReactorGroups(postId, groups, !allComplete);

  const showingFiltered = selected !== null && !filterLocally;
  const active = showingFiltered ? filtered : all;
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = active;
  const isPlaceholder = showingFiltered && filtered.isPlaceholderData;
  const people = filterLocally
    ? allPeople.filter((person) => person.emoji === selected)
    : (active.data?.pages.flatMap((page) => page.items) ?? []);
  const isLoading = all.isLoading || (showingFiltered && filtered.isLoading);
  const isError = active.isError;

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
          // Com placeholder em tela, a próxima página é a do grupo
          // anterior: a paginação espera os dados reais chegarem.
          if (hasNextPage && !isFetchingNextPage && !isPlaceholder) {
            void fetchNextPage();
          }
        }
      },
      { root, rootMargin: '80px' },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isPlaceholder,
    people.length,
  ]);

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
        <Styled.List ref={listRef} $dimmed={isPlaceholder}>
          {isError ? (
            <Styled.Empty>Não foi possível carregar as reações.</Styled.Empty>
          ) : isLoading ? (
            <ReactorListSkeleton />
          ) : people.length === 0 ? (
            <Styled.Empty>Ninguém reagiu ainda.</Styled.Empty>
          ) : (
            <>
              {people.map((person, index) => (
                <Styled.Row
                  key={`${person.emoji}-${person.user?.publicId ?? index}`}
                >
                  <img src={avatarUrl(person.user ?? undefined)} alt="" />
                  <Styled.Who>
                    <strong>{person.user?.fullName}</strong>
                    <span>
                      <ProfileLink username={person.user?.username}>
                        @{person.user?.username}
                      </ProfileLink>
                    </span>
                  </Styled.Who>
                  <ReactionGlyph emoji={person.emoji} size={18} />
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
