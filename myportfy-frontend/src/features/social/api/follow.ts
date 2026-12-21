import { api } from "../../../shared/api/client";
import type { FollowListKind, FollowPage, FollowState } from "../types";

/** Seguir é idempotente no servidor (PUT/DELETE). */
export async function followUser(username: string) {
  const response = await api.put<FollowState>(
    `/users/${encodeURIComponent(username)}/follow`,
  );
  return response.data;
}

export async function unfollowUser(username: string) {
  const response = await api.delete<FollowState>(
    `/users/${encodeURIComponent(username)}/follow`,
  );
  return response.data;
}

/** Lista keyset de seguidores/seguindo (sem total, só nextCursor). */
export async function getFollowList(
  username: string,
  kind: FollowListKind,
  cursor?: string,
) {
  const response = await api.get<FollowPage>(
    `/users/${encodeURIComponent(username)}/${kind}`,
    { params: { size: 20, ...(cursor ? { cursor } : {}) } },
  );
  return response.data;
}
