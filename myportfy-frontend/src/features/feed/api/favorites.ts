import { api } from '../../../shared/api/client';
import type { Post } from '../types/post';

export type FavoriteState = {
  postPublicId: string | null;
  favoritedByMe: boolean;
};

export type FavoritePage = {
  items: Post[];
  nextCursor: string | null;
};

/** Favoritar é idempotente no servidor (PUT/DELETE), privado. */
export async function favoritePost(postId: string) {
  const response = await api.put<FavoriteState>(`/posts/${postId}/favorite`);
  return response.data;
}

export async function unfavoritePost(postId: string) {
  const response = await api.delete<FavoriteState>(`/posts/${postId}/favorite`);
  return response.data;
}

/** Salvos keyset pela data do favorito (sem total, só nextCursor). */
export async function getFavorites(cursor?: string) {
  const response = await api.get<FavoritePage>('/posts/favorites', {
    params: { size: 10, ...(cursor ? { cursor } : {}) },
  });
  return response.data;
}
