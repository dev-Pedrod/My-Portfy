import {
  keepPreviousData,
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
import {
  HEART_EMOJI,
  type ReactionListResponse,
  type ReactionSummaryGroup,
} from '../types';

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
    mine: post.myReaction ?? (post.reactedByMe ? HEART_EMOJI : null),
    count: post.reactionCount ?? 0,
    summary: post.reactionSummary ?? [],
  });
  const { myReaction, reactionCount, reactionSummary } = queued;

  // O cache do feed acompanha o que a tela mostra (otimista,
  // reconciliado ou revertido): é o mesmo patch para todos os
  // desfechos, sem snapshot/rollback manual.
  const displayKey = `${myReaction ?? ''}|${reactionCount}|${reactionSummary
    .map((group) => `${group.emoji}:${group.count}`)
    .join(',')}`;
  useEffect(() => {
    if (post.publicId === undefined) return;
    patchFeedPost(queryClient, post.publicId, {
      reactedByMe: myReaction !== null,
      myReaction,
      reactionCount,
      reactionSummary,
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
    reactionSummary,
    toggle: (emoji: string = HEART_EMOJI) => queued.toggle(emoji),
  };
}

/**
 * Opções da infinite query de "quem reagiu", compartilhadas entre a
 * query da folha e a pré-busca dos grupos (#894): mesma chave, mesma
 * função e mesmo staleTime — a pré-busca só aquece o cache que a
 * folha lê ao trocar de chip.
 */
function reactorsQueryOptions(postId: string, type?: string) {
  return {
    queryKey: [...queryKeys.reactors(postId), type ?? null] as const,
    queryFn: ({ pageParam }: { pageParam: string | undefined }) =>
      getPostReactions(postId, pageParam, type),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage: ReactionListResponse) =>
      lastPage.nextCursor ?? undefined,
    staleTime: 30_000,
  };
}

/**
 * Quem reagiu, buscado só quando a folha abre, paginado por cursor
 * com infinite scroll. `type` filtra por um grupo de emoji (#855);
 * sem filtro, a página traz todo mundo e cada linha mostra o emoji
 * da pessoa. Os grupos e o total vêm na resposta de qualquer página.
 * Trocar de chip mantém os dados anteriores como placeholder
 * (#894): a lista exibida não some enquanto a página do novo grupo
 * não chega.
 */
export function useReactors(
  postId: string | undefined,
  enabled: boolean,
  type?: string,
) {
  return useInfiniteQuery({
    ...reactorsQueryOptions(postId ?? '', type),
    enabled: enabled && postId !== undefined,
    placeholderData: keepPreviousData,
  });
}

/** Grupos pré-buscados ao abrir a folha (#894): só os mais reagidos. */
const PREFETCHED_REACTION_GROUPS = 3;

/**
 * Pré-busca da primeira página dos grupos mais reagidos ao abrir a
 * folha (#894): quem toca num desses chips encontra a página em
 * cache, sem espera. O teto é o desenho — os grupos chegam
 * ordenados por contagem desc e só os 3 primeiros entram; com 100
 * emojis diferentes na folha, são 3 requisições extras, nunca uma
 * por grupo. Os demais grupos seguem sob demanda, ao tocar no chip.
 */
export function usePrefetchReactorGroups(
  postId: string | undefined,
  groups: ReactionSummaryGroup[],
  enabled: boolean,
) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!enabled || postId === undefined) return;
    for (const group of groups.slice(0, PREFETCHED_REACTION_GROUPS)) {
      void queryClient.prefetchInfiniteQuery(
        reactorsQueryOptions(postId, group.emoji),
      );
    }
  }, [enabled, groups, postId, queryClient]);
}
