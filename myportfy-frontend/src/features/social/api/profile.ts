import { api } from "../../../shared/api/client";
import type { ActivityPage, ProfilePostPage, UserProfile } from "../types";

/** Perfil público: cabeçalho + 5 posts recentes (2 queries no back). */
export async function getUserProfile(username: string) {
  const response = await api.get<UserProfile>(
    `/users/${encodeURIComponent(username)}/profile`,
  );
  return response.data;
}

/** Posts do perfil, keyset por cursor (Ver todos). */
export async function getProfilePosts(username: string, cursor?: string) {
  const response = await api.get<ProfilePostPage>(
    `/users/${encodeURIComponent(username)}/posts`,
    { params: { size: 10, ...(cursor ? { cursor } : {}) } },
  );
  return response.data;
}

/** Interações públicas do perfil, keyset por cursor. */
export async function getProfileActivity(username: string, cursor?: string) {
  const response = await api.get<ActivityPage>(
    `/users/${encodeURIComponent(username)}/activity`,
    { params: { size: 20, ...(cursor ? { cursor } : {}) } },
  );
  return response.data;
}
