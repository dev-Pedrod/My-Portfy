import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { queryKeys } from "../../../shared/api/query-keys";
import type { FeedPage } from "../../../shared/types/feed-page";
import type { Post } from "../../feed/types/post";
import {
  getPostReactions,
  reactToPost,
  unreactToPost,
} from "../api/interactions";
import type { ReactionType } from "../types";

function patchFeedPost(
  queryClient: ReturnType<typeof useQueryClient>,
  postId: number,
  patch: Partial<Post>,
) {
  queryClient.setQueriesData<FeedPage<Post>>({ queryKey: ["feed"] }, (page) =>
    page
      ? {
          ...page,
          content: page.content.map((item) =>
            item.id === postId ? { ...item, ...patch } : item,
          ),
        }
      : page,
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
    post.myReactionType ?? (post.reactedByMe ? "LIKE" : null),
  );
  const [reactionCount, setReactionCount] = useState(post.reactionCount ?? 0);

  useEffect(() => {
    setLike(Boolean(post.reactedByMe));
    setMyReaction(
      post.myReactionType ?? (post.reactedByMe ? "LIKE" : null),
    );
    setReactionCount(post.reactionCount ?? 0);
  }, [post.reactedByMe, post.myReactionType, post.reactionCount]);

  const mutation = useMutation({
    // A intenção (remover ou reagir) é capturada no clique: o
    // estado otimista muda myReaction antes da mutation executar.
    mutationFn: async (input: { type: ReactionType; removing: boolean }) => {
      if (post.id === undefined) throw new Error("Post sem id.");
      return input.removing
        ? unreactToPost(post.id)
        : reactToPost(post.id, input.type);
    },
    onMutate: async ({ type }) => {
      const previous = { liked: isLiked, count: reactionCount, mine: myReaction };
      const removing = previous.mine === type;
      const next = {
        reactedByMe: !removing,
        myReactionType: removing ? null : type,
        reactionCount: Math.max(
          0,
          previous.count + (removing ? -1 : previous.mine ? 0 : 1),
        ),
      };
      setLike(next.reactedByMe);
      setMyReaction(next.myReactionType);
      setReactionCount(next.reactionCount);
      let previousFeed: Array<[readonly unknown[], FeedPage<Post> | undefined]> = [];
      if (post.id !== undefined) {
        await queryClient.cancelQueries({ queryKey: ["feed"] });
        previousFeed = queryClient.getQueriesData<FeedPage<Post>>({
          queryKey: ["feed"],
        });
        patchFeedPost(queryClient, post.id, next);
      }
      return { previous, previousFeed };
    },
    onError: (_error, _type, context) => {
      if (!context) return;
      setLike(context.previous.liked);
      setMyReaction(context.previous.mine);
      setReactionCount(context.previous.count);
      context.previousFeed.forEach(([key, data]) =>
        queryClient.setQueryData(key, data),
      );
    },
    onSuccess: (result) => {
      setLike(result.reactedByMe);
      setMyReaction(result.reactedByMe ? result.type : null);
      setReactionCount(result.reactionCount);
      if (post.id !== undefined) {
        patchFeedPost(queryClient, post.id, {
          reactedByMe: result.reactedByMe,
          myReactionType: result.reactedByMe ? result.type : null,
          reactionCount: result.reactionCount,
        });
        void queryClient.invalidateQueries({
          queryKey: queryKeys.reactors(post.id),
        });
      }
    },
  });

  return {
    isLiked,
    myReaction,
    reactionCount,
    isPending: mutation.isPending,
    toggle: (type: ReactionType = "LIKE") =>
      mutation.mutateAsync({ type, removing: myReaction === type }),
  };
}

/** Quem reagiu, buscado só quando a lista abre. */
export function useReactors(postId: number | undefined, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.reactors(postId ?? 0),
    queryFn: () => getPostReactions(postId as number),
    enabled: enabled && postId !== undefined,
    staleTime: 30_000,
  });
}
