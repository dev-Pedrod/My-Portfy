import { useEffect, useMemo, useReducer } from 'react';
import { useQuery } from '@tanstack/react-query';

import {
  getPendingFollow,
  overlayFollow,
  subscribeFollowQueue,
} from '../../../social/follows/queue';
import { getDiscoverCreators } from '../../api/discover';
import type { Post } from '../../types/post';
import type { SuggestedAuthor } from './SuggestionList';

const SUGGESTION_LIMIT = 5;

/**
 * Estado efetivo da minha relação com o autor: o que o servidor
 * disse (`followedByMe` do payload) com o gesto otimista da fila
 * de seguir por cima — o mesmo estado que o botão Seguir/Seguindo
 * pinta (#792). A fila não corrige o payload dos posts no cache,
 * então quem deriva do payload aplica o overlay também.
 */
function isFollowedByMe(author: SuggestedAuthor): boolean {
  const pending = author.publicId
    ? getPendingFollow(author.publicId)
    : undefined;
  return overlayFollow(
    { following: author.followedByMe ?? false, followerCount: null },
    pending,
  ).following;
}

/**
 * Autores sugeridos (#935): únicos, sem o próprio usuário e sem
 * quem ele já segue — "Criadores para conhecer" é para conhecer
 * gente nova. A lista NÃO é completada com seguidos quando faltam
 * nomes: com poucos (ou nenhum) sobrando, vale o que houver e a
 * mensagem de reserva de cada superfície.
 */
export function deriveSuggestedAuthors(
  posts: Post[],
  ownUsername: string | undefined,
): SuggestedAuthor[] {
  const seen = new Map<string, SuggestedAuthor>();
  for (const post of posts) {
    const author = post.author;
    if (!author?.username || author.username === ownUsername) continue;
    if (isFollowedByMe(author)) continue;
    seen.set(author.username, author);
  }
  return [...seen.values()].slice(0, SUGGESTION_LIMIT);
}

/**
 * Derivação reativa à fila de seguir: seguir alguém pela própria
 * lista tira a pessoa das sugestões na hora (estado otimista),
 * sem esperar refetch do feed — e deixar de seguir a devolve.
 */
export function useSuggestedAuthors(
  posts: Post[],
  ownUsername: string | undefined,
): SuggestedAuthor[] {
  const [followVersion, bumpFollowVersion] = useReducer(
    (value: number) => value + 1,
    0,
  );
  useEffect(() => subscribeFollowQueue(() => bumpFollowVersion()), []);
  return useMemo(
    () => deriveSuggestedAuthors(posts, ownUsername),
    // followVersion é a invalidação vinda da fila de seguir
    // (estado externo ao React, lido na derivação).
    [posts, ownUsername, followVersion],
  );
}

/**
 * Reserva da derivação (#1061): quando a lista derivada do feed
 * fica vazia e o feed já carregou, o cartão busca criadores fora
 * do feed no `GET /users/discover`. Quem chama controla o
 * `enabled` (derivação vazia + fonte carregada + logado) — nunca
 * em paralelo com o feed e nunca para completar lista parcial.
 * A lista da reserva passa pelo mesmo overlay da fila de seguir
 * da derivação: seguir alguém por ela tira a pessoa do cartão na
 * hora, sem esperar nova busca.
 */
export function useDiscoverFallback(enabled: boolean): SuggestedAuthor[] {
  const [followVersion, bumpFollowVersion] = useReducer(
    (value: number) => value + 1,
    0,
  );
  useEffect(() => subscribeFollowQueue(() => bumpFollowVersion()), []);
  const query = useQuery({
    queryKey: ['users', 'discover'],
    queryFn: getDiscoverCreators,
    enabled,
    staleTime: 60_000,
  });
  return useMemo(
    () => (query.data ?? []).filter((author) => !isFollowedByMe(author)),
    // followVersion é a invalidação vinda da fila de seguir
    // (estado externo ao React, lido no filtro).
    [query.data, followVersion],
  );
}
