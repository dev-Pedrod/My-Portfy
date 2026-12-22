import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { queryKeys } from '../../../shared/api/query-keys';
import {
  getProfileActivity,
  getProfilePosts,
  getUserProfile,
} from '../api/profile';

export function usePublicProfile(username: string) {
  return useQuery({
    queryKey: queryKeys.publicProfile(username),
    queryFn: () => getUserProfile(username),
    enabled: username.length > 0,
    staleTime: 30_000,
  });
}

/** Lista completa de posts (Ver todos), paginada por scroll. */
export function useProfilePosts(username: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ['public-profile-posts', username.toLowerCase()],
    queryFn: ({ pageParam }) => getProfilePosts(username, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: enabled && username.length > 0,
    staleTime: 30_000,
  });
}

/** Interações públicas, paginadas por scroll. */
export function useProfileActivity(username: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ['public-profile-activity', username.toLowerCase()],
    queryFn: ({ pageParam }) => getProfileActivity(username, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: enabled && username.length > 0,
    staleTime: 30_000,
  });
}
