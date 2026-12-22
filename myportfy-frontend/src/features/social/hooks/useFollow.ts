import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { useCallback } from 'react';

import { queryKeys } from '../../../shared/api/query-keys';
import { followUser, getFollowList, unfollowUser } from '../api/follow';
import { useFollowUiStore } from '../store';
import type { FollowListKind } from '../types';

/**
 * Alternar seguir com optimistic update: o override acende todos os
 * botões da pessoa na hora, a resposta reconcilia o contador e a
 * falha desfaz (rollback) para o estado anterior.
 */
export function useToggleFollow(username: string, followedByMe: boolean) {
  const queryClient = useQueryClient();
  const override = useFollowUiStore(
    (state) => state.overrides[username.toLowerCase()],
  );
  const setOverride = useFollowUiStore((state) => state.setOverride);
  const followed = override ?? followedByMe;

  const mutation = useMutation({
    mutationFn: (next: boolean) =>
      next ? followUser(username) : unfollowUser(username),
    onMutate: (next) => {
      const previous = followed;
      setOverride(username, next);
      return { previous };
    },
    onSuccess: (state) => {
      setOverride(username, state.followedByMe);
      // O feed Seguindo muda com o follow; o Geral não precisa
      // refetch (o override já sincroniza os botões dele).
      void queryClient.invalidateQueries({
        predicate: (query) =>
          query.queryKey[0] === 'feed' && query.queryKey.includes('following'),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.publicPortfolio(username),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.publicProfile(username),
      });
    },
    onError: (_error, _next, context) => {
      if (context) setOverride(username, context.previous);
    },
  });

  const toggle = useCallback(async () => {
    if (mutation.isPending) return;
    await mutation.mutateAsync(!followed);
  }, [mutation, followed]);

  return { followed, toggle, isPending: mutation.isPending };
}

/** Lista de seguidores/seguindo paginada por cursor (scroll). */
export function useFollowList(
  username: string,
  kind: FollowListKind,
  enabled: boolean,
) {
  return useInfiniteQuery({
    queryKey: ['follow-list', username.toLowerCase(), kind],
    queryFn: ({ pageParam }) => getFollowList(username, kind, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: enabled && username.length > 0,
    staleTime: 30_000,
  });
}
