import { useInfiniteQuery } from '@tanstack/react-query';

import { getFollowList } from '../api/follow';
import type { FollowListKind } from '../types';

/**
 * Alternar seguir não mora aqui: o clique registra o estado
 * desejado na fila de seguir (`features/social/follows/`) e o
 * envio é em lote; os endpoints unitários saíram na #793.
 */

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
