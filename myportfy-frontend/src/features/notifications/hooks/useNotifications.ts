import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';

import { queryKeys } from '../../../shared/api/query-keys';
import type { CursorPage } from '../../../shared/types/cursor-page';
import {
  getNotifications,
  getUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/notifications';
import type { AppNotification } from '../types';

const POLL_MS = 60_000;

type ListData = InfiniteData<CursorPage<AppNotification>, string | undefined>;

/**
 * Contador de não lidas com polling leve. O TanStack pausa o
 * intervalo com a aba oculta e atualiza ao voltar o foco.
 */
export function useUnreadCount() {
  return useQuery({
    queryKey: queryKeys.unreadCount,
    queryFn: getUnreadCount,
    staleTime: POLL_MS,
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
}

/**
 * Lista do sino em páginas de 5 por cursor: a abertura busca só as
 * 5 mais recentes e o scroll do dropdown pede as próximas. Fechar o
 * dropdown descarta as páginas (ver NotificationBell), então reabrir
 * volta às 5 mais recentes atualizadas.
 */
export function useNotificationList(enabled: boolean) {
  return useInfiniteQuery({
    queryKey: queryKeys.notifications,
    queryFn: ({ pageParam }) => getNotifications(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled,
    staleTime: 15_000,
  });
}

function mapItems(
  data: ListData | undefined,
  change: (item: AppNotification) => AppNotification,
): ListData | undefined {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      items: page.items.map(change),
    })),
  };
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => markNotificationRead(id),
    onMutate: async (id) => {
      const previousList = queryClient.getQueryData<ListData>(
        queryKeys.notifications,
      );
      const previousCount = queryClient.getQueryData<number>(
        queryKeys.unreadCount,
      );
      const wasUnread = previousList?.pages.some((page) =>
        page.items.some((item) => item.publicId === id && !item.read),
      );
      queryClient.setQueryData<ListData>(queryKeys.notifications, (data) =>
        mapItems(data, (item) =>
          item.publicId === id ? { ...item, read: true } : item,
        ),
      );
      if (wasUnread) {
        queryClient.setQueryData<number>(queryKeys.unreadCount, (count) =>
          Math.max(0, (count ?? 1) - 1),
        );
      }
      return { previousList, previousCount };
    },
    onError: (_error, _id, context) => {
      if (context?.previousList) {
        queryClient.setQueryData(queryKeys.notifications, context.previousList);
      }
      if (context?.previousCount !== undefined) {
        queryClient.setQueryData(queryKeys.unreadCount, context.previousCount);
      }
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => markAllNotificationsRead(),
    onSuccess: () => {
      queryClient.setQueryData<ListData>(queryKeys.notifications, (data) =>
        mapItems(data, (item) => ({ ...item, read: true })),
      );
      queryClient.setQueryData<number>(queryKeys.unreadCount, 0);
    },
  });
}
