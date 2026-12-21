import { api } from "../../../shared/api/client";
import type {
  BlockMuteKind,
  BlockMutePage,
  BlockState,
  MuteDuration,
  MuteState,
} from "../types";

/** Silenciar é idempotente no servidor; repetir renova a duração. */
export async function muteUser(username: string, duration: MuteDuration) {
  const response = await api.put<MuteState>(
    `/users/${encodeURIComponent(username)}/mute`,
    { duration },
  );
  return response.data;
}

export async function unmuteUser(username: string) {
  const response = await api.delete<MuteState>(
    `/users/${encodeURIComponent(username)}/mute`,
  );
  return response.data;
}

/** Bloquear é idempotente e remove os follows dos dois lados. */
export async function blockUser(username: string) {
  const response = await api.put<BlockState>(
    `/users/${encodeURIComponent(username)}/block`,
  );
  return response.data;
}

export async function unblockUser(username: string) {
  const response = await api.delete<BlockState>(
    `/users/${encodeURIComponent(username)}/block`,
  );
  return response.data;
}

/** Lista própria (configurações) keyset, sem total. */
export async function getBlockMuteList(
  kind: BlockMuteKind,
  cursor?: string,
) {
  const response = await api.get<BlockMutePage>(`/users/me/${kind}`, {
    params: { size: 20, ...(cursor ? { cursor } : {}) },
  });
  return response.data;
}
