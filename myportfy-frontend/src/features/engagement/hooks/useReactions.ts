import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { queryKeys } from '../../../shared/api/query-keys';
import type { FeedPage } from '../../../shared/types/feed-page';
import type { Post } from '../../feed/types/post';
import {
  getPostReactions,
  reactToPost,
  unreactToPost,
} from '../api/interactions';
import { nextReactionTypes, type ReactionType } from '../types';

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
 * Reagir com optimistic update: acende na hora (estado local e
 * cache do feed), reconcilia com a resposta da API e desfaz tudo
 * se falhar.
 */
export function useToggleReaction(post: Post) {
  const queryClient = useQueryClient();
  const [isLiked, setLike] = useState(Boolean(post.reactedByMe));
  const [myReaction, setMyReaction] = useState<ReactionType | null>(
    post.myReactionType ?? (post.reactedByMe ? 'LIKE' : null),
  );
  const [reactionCount, setReactionCount] = useState(post.reactionCount ?? 0);
  const [reactionTypes, setReactionTypes] = useState<ReactionType[]>(
    post.reactionTypes ?? [],
  );

  useEffect(() => {
    setLike(Boolean(post.reactedByMe));
    setMyReaction(post.myReactionType ?? (post.reactedByMe ? 'LIKE' : null));
    setReactionCount(post.reactionCount ?? 0);
    setReactionTypes(post.reactionTypes ?? []);
    // reactionTypes é array novo a cada render do pai; comparar conteúdo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    post.reactedByMe,
    post.myReactionType,
    post.reactionCount,
    (post.reactionTypes ?? []).join(','),
  ]);

  const mutation = useMutation({
    // A intenção (remover ou reagir) é capturada no clique: o
    // estado otimista muda myReaction antes da mutation executar.
    mutationFn: async (input: { type: ReactionType; removing: boolean }) => {
      if (post.publicId === undefined) throw new Error('Post sem id.');
      return input.removing
        ? unreactToPost(post.publicId)
        : reactToPost(post.publicId, input.type);
    },
    onMutate: async ({ type }) => {
      const previous = {
        liked: isLiked,
        count: reactionCount,
        mine: myReaction,
        types: reactionTypes,
      };
      const removing = previous.mine === type;
      const next = {
        reactedByMe: !removing,
        myReactionType: removing ? null : type,
        reactionCount: Math.max(
          0,
          previous.count + (removing ? -1 : previous.mine ? 0 : 1),
        ),
      };
      const nextTypes = nextReactionTypes(
        previous.types,
        previous.mine,
        next.myReactionType,
        next.reactionCount,
      );
      setLike(next.reactedByMe);
      setMyReaction(next.myReactionType);
      setReactionCount(next.reactionCount);
      setReactionTypes(nextTypes);
      let previousFeed: Array<
        [readonly unknown[], InfiniteData<FeedPage<Post>> | undefined]
      > = [];
      if (post.publicId !== undefined) {
        await queryClient.cancelQueries({ queryKey: ['feed'] });
        previousFeed = queryClient.getQueriesData<InfiniteData<FeedPage<Post>>>(
          {
            queryKey: ['feed'],
          },
        );
        patchFeedPost(queryClient, post.publicId, {
          ...next,
          reactionTypes: nextTypes,
        });
      }
      return { previous, previousFeed };
    },
    onError: (_error, _type, context) => {
      if (!context) return;
      setLike(context.previous.liked);
      setMyReaction(context.previous.mine);
      setReactionCount(context.previous.count);
      setReactionTypes(context.previous.types);
      context.previousFeed.forEach(([key, data]) =>
        queryClient.setQueryData(key, data),
      );
    },
    onSuccess: (result) => {
      setLike(result.reactedByMe);
      setMyReaction(result.reactedByMe ? result.type : null);
      setReactionCount(result.reactionCount);
      // O resumo da resposta é autoritativo: reflete a mutação já
      // persistida, inclusive tipos de outras pessoas.
      setReactionTypes(result.reactionTypes);
      if (post.publicId !== undefined) {
        patchFeedPost(queryClient, post.publicId, {
          reactedByMe: result.reactedByMe,
          myReactionType: result.reactedByMe ? result.type : null,
          reactionCount: result.reactionCount,
          reactionTypes: result.reactionTypes,
        });
        void queryClient.invalidateQueries({
          queryKey: queryKeys.reactors(post.publicId),
        });
      }
    },
  });

  return {
    isLiked,
    myReaction,
    reactionCount,
    reactionTypes,
    isPending: mutation.isPending,
    toggle: (type: ReactionType = 'LIKE') =>
      mutation.mutateAsync({ type, removing: myReaction === type }),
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
