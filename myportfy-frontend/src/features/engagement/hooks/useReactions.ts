import {
  useInfiniteQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { useEffect } from 'react';

import { queryKeys } from '../../../shared/api/query-keys';
import type { FeedPage } from '../../../shared/types/feed-page';
import type { Post } from '../../feed/types/post';
import { getPostReactions } from '../api/interactions';
import { subscribeReactionQueue } from '../reactions/queue';
import { useQueuedReaction } from '../reactions/useQueuedReaction';
import type { ReactionType } from '../types';

/**
 * Atualiza o post em todas as páginas do feed em cache. O feed é
 * uma infinite query: o cache guarda `{ pages, pageParams }`, não
 * uma página solta. Tratar como página fazia `page.content.map`
 * estourar no onMutate e a mutation nunca chegava a chamar a API —
 * a reação acendia na tela, mas não registrava no servidor.
 * Queries vizinhas sob o prefixo "feed" (ex.: sugestões) não têm
 * `pages` e ficam intactas.
 */
function patchFeedPost(
  queryClient: ReturnType<typeof useQueryClient>,
  postId: string,
  patch: Partial<Post>,
) {
  queryClient.setQueriesData<InfiniteData<FeedPage<Post>>>(
    { queryKey: ['feed'] },
    (data) =>
      data && Array.isArray(data.pages)
        ? {
            ...data,
            pages: data.pages.map((page) => ({
              ...page,
              content: page.content.map((item) =>
                item.publicId === postId ? { ...item, ...patch } : item,
              ),
            })),
          }
        : data,
  );
}

/**
 * Reagir a post pela fila em lote (#788): o clique só registra o
 * estado desejado na fila e pinta o overlay — nada de mutation por
 * clique, botão desabilitado ou espera de rede. A reconciliação
 * (resumo autoritativo, reversão silenciosa) chega pelos eventos da
 * fila e é espelhada no cache do feed a cada mudança de exibição.
 */
export function useToggleReaction(post: Post) {
  const queryClient = useQueryClient();
  const target =
    post.publicId !== undefined
      ? ({ kind: 'POST', id: post.publicId } as const)
      : null;
  const queued = useQueuedReaction(target, {
    mine: post.myReactionType ?? (post.reactedByMe ? 'LIKE' : null),
    count: post.reactionCount ?? 0,
    types: post.reactionTypes ?? [],
  });
  const { myReaction, reactionCount, reactionTypes } = queued;

  // O cache do feed acompanha o que a tela mostra (otimista,
  // reconciliado ou revertido): é o mesmo patch para todos os
  // desfechos, sem snapshot/rollback manual.
  const displayKey = `${myReaction ?? ''}|${reactionCount}|${reactionTypes.join(',')}`;
  useEffect(() => {
    if (post.publicId === undefined) return;
    patchFeedPost(queryClient, post.publicId, {
      reactedByMe: myReaction !== null,
      myReactionType: myReaction,
      reactionCount,
      reactionTypes,
    });
    // A identidade muda a cada render; a chave serializada é a
    // dependência real (mesmo padrão do sync de props).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayKey, post.publicId, queryClient]);

  // Quem reagiu pode ter mudado quando o lote confirma: invalida a
  // lista para a próxima abertura buscar o resumo autoritativo.
  useEffect(() => {
    if (!target) return;
    return subscribeReactionQueue((event) => {
      if (
        event.type === 'applied' &&
        event.target.kind === 'POST' &&
        event.target.id === target.id
      ) {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.reactors(target.id),
        });
      }
    });
  }, [queryClient, target]);

  return {
    isLiked: queued.isLiked,
    myReaction,
    reactionCount,
    reactionTypes,
    toggle: (type: ReactionType = 'LIKE') => queued.toggle(type),
  };
}

/** Quem reagiu, buscado só quando a lista abre, paginado por cursor. */
export function useReactors(postId: string | undefined, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: queryKeys.reactors(postId ?? ''),
    queryFn: ({ pageParam }) => getPostReactions(postId as string, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: enabled && postId !== undefined,
    staleTime: 30_000,
  });
}
