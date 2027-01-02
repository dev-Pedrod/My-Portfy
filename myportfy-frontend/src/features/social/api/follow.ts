import { api } from '../../../shared/api/client';
import type { FollowListKind, FollowPage } from '../types';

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
