import axios from 'axios';

import { api, UPLOAD_TIMEOUT_MS } from '../../../shared/api/client';
import type {
  CursorPage,
  PostComment,
  ReactionResponse,
  ReactionType,
  ReactionUser,
} from '../types';

const TRANSIENT_STATUSES = new Set([500, 502, 503, 504]);

/**
 * Reagir/remover é idempotente no back (PUT/DELETE da própria
 * reação): uma nova tentativa curta cobre deploy/cold start do
 * servidor sem duplicar reação nem contador. Erro de permissão,
 * validação ou sessão não entra no retry.
 */
async function withTransientRetry<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    const status = axios.isAxiosError(error)
      ? error.response?.status
      : undefined;
    const transient =
      axios.isAxiosError(error) &&
      (!error.response ||
        (status !== undefined && TRANSIENT_STATUSES.has(status)));
    if (!transient) throw error;
    await new Promise((resolve) => setTimeout(resolve, 800));
    return operation();
  }
}

export async function reactToPost(postId: number, type: ReactionType = 'LIKE') {
  return withTransientRetry(async () => {
    const response = await api.put<ReactionResponse>(
      `/posts/${postId}/reactions/me`,
      { type },
    );
    return response.data;
  });
}

export async function getPostReactions(postId: number) {
  const response = await api.get<CursorPage<ReactionUser>>(
    `/posts/${postId}/reactions`,
    { params: { limit: 50 } },
  );
  return response.data;
}

export async function unreactToPost(postId: number) {
  return withTransientRetry(async () => {
    const response = await api.delete<ReactionResponse>(
      `/posts/${postId}/reactions/me`,
    );
    return response.data;
  });
}

export async function getTopComments(postIds: number[]) {
  if (postIds.length === 0) return {} as Record<string, PostComment>;
  const response = await api.get<Record<string, PostComment>>(
    '/posts/top-comments',
    { params: { ids: postIds.join(',') } },
  );
  return response.data;
}

export async function getComments(
  postId: number,
  cursor?: string | null,
  sort: 'recent' | 'relevant' = 'recent',
) {
  const response = await api.get<CursorPage<PostComment>>(
    `/posts/${postId}/comments`,
    { params: { limit: 20, sort, ...(cursor ? { cursor } : {}) } },
  );
  return response.data;
}

export async function uploadCommentImage(postId: number, image: File) {
  const { assertGifWithinLimits, compressImage } =
    await import('../../../shared/lib/image-compression');
  // Comentário exibe a imagem em no máximo ~360px CSS; 800px cobre
  // retina com margem e economiza banda/armazenamento. GIF animado
  // não é reencodado, mas precisa caber nos limites de peso/tamanho.
  await assertGifWithinLimits(image);
  const prepared = await compressImage(image, {
    maxDimension: 800,
    skipMaxBytes: 150 * 1024,
  });
  const formData = new FormData();
  formData.append('file', prepared);
  const response = await api.post<{ url: string }>(
    `/posts/${postId}/comments/upload-image`,
    formData,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: UPLOAD_TIMEOUT_MS,
    },
  );
  return response.data.url;
}

export async function reactToComment(
  postId: number,
  commentId: number,
  type: ReactionType = 'LIKE',
) {
  return withTransientRetry(async () => {
    const response = await api.put<{
      commentId: number;
      reactionCount: number;
      reactedByMe: boolean;
      type: ReactionType;
    }>(`/posts/${postId}/comments/${commentId}/reactions/me`, { type });
    return response.data;
  });
}

export async function unreactToComment(postId: number, commentId: number) {
  return withTransientRetry(async () => {
    const response = await api.delete<{
      commentId: number;
      reactionCount: number;
      reactedByMe: boolean;
      type: ReactionType;
    }>(`/posts/${postId}/comments/${commentId}/reactions/me`);
    return response.data;
  });
}

export async function getReplies(
  postId: number,
  commentId: number,
  cursor?: string | null,
) {
  const response = await api.get<CursorPage<PostComment>>(
    `/posts/${postId}/comments/${commentId}/replies`,
    { params: { limit: 20, ...(cursor ? { cursor } : {}) } },
  );
  return response.data;
}

export async function createComment(
  postId: number,
  content: string,
  parentId?: number | null,
  imageUrl?: string | null,
) {
  const response = await api.post<PostComment>(`/posts/${postId}/comments`, {
    content,
    parentId: parentId ?? null,
    imageUrl: imageUrl ?? null,
  });
  return response.data;
}

export async function updateComment(
  postId: number,
  commentId: number,
  content: string,
) {
  const response = await api.put<PostComment>(
    `/posts/${postId}/comments/${commentId}`,
    { content },
  );
  return response.data;
}

export async function deleteComment(postId: number, commentId: number) {
  await api.delete(`/posts/${postId}/comments/${commentId}`);
}
