import { api } from "../../../shared/api/client";
import type { CursorPage } from "../../../shared/types/cursor-page";
import type { AppNotification } from "../types";

export async function getNotifications(cursor?: string | null) {
  const response = await api.get<CursorPage<AppNotification>>(
    "/notifications",
    { params: { limit: 20, ...(cursor ? { cursor } : {}) } },
  );
  return response.data;
}

export async function getUnreadCount() {
  const response = await api.get<{ unread: number }>(
    "/notifications/unread-count",
  );
  return response.data.unread;
}

export async function markNotificationRead(id: number) {
  await api.post(`/notifications/${id}/read`);
}

export async function markAllNotificationsRead() {
  await api.post("/notifications/read-all");
}
