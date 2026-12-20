import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { queryKeys } from "../../../shared/api/query-keys";
import {
  getNotifications,
  getUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "../api/notifications";
import type { AppNotification } from "../types";

const POLL_MS = 60_000;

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

/** Lista do sino, buscada só quando o dropdown abre. */
export function useNotificationList(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.notifications,
    queryFn: () => getNotifications(),
    enabled,
    staleTime: 15_000,
  });
}

type ListData = { items: AppNotification[]; nextCursor: string | null };

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => markNotificationRead(id),
    onMutate: async (id) => {
      const previousList = queryClient.getQueryData<ListData>(
        queryKeys.notifications,
      );
      const previousCount = queryClient.getQueryData<number>(
        queryKeys.unreadCount,
      );
      const wasUnread = previousList?.items.some(
        (item) => item.id === id && !item.read,
      );
      queryClient.setQueryData<ListData>(queryKeys.notifications, (data) =>
        data
          ? {
              ...data,
              items: data.items.map((item) =>
                item.id === id ? { ...item, read: true } : item,
              ),
            }
          : data,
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
        data
          ? { ...data, items: data.items.map((item) => ({ ...item, read: true })) }
          : data,
      );
      queryClient.setQueryData<number>(queryKeys.unreadCount, 0);
    },
  });
}
