import axios from 'axios';

import { api, UPLOAD_TIMEOUT_MS } from '../../../shared/api/client';
import type {
  CommentReactionResponse,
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

export async function getPostReactions(postId: number, cursor?: string) {
  const response = await api.get<CursorPage<ReactionUser>>(
    `/posts/${postId}/reactions`,
    { params: { limit: 50, ...(cursor ? { cursor } : {}) } },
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

export async function uploadCommentImage(postId: number | string, image: File) {
  const { assertGifWithinLimits } =
    await import('../../../shared/lib/gif-image');
  // O arquivo original sobe como está (#523). GIF animado não é
  // reencodado, mas precisa caber nos limites de peso/tamanho.
  await assertGifWithinLimits(image);
  const formData = new FormData();
  formData.append('file', image);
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
  postId: number | string,
  commentPublicId: string,
  type: ReactionType = 'LIKE',
) {
  return withTransientRetry(async () => {
    const response = await api.put<CommentReactionResponse>(
      `/posts/${postId}/comments/${commentPublicId}/reactions/me`,
      { type },
    );
    return response.data;
  });
}

export async function unreactToComment(
  postId: number | string,
  commentPublicId: string,
) {
  return withTransientRetry(async () => {
    const response = await api.delete<CommentReactionResponse>(
      `/posts/${postId}/comments/${commentPublicId}/reactions/me`,
    );
    return response.data;
  });
}

export async function getReplies(
  postId: number | string,
  commentPublicId: string,
  cursor?: string | null,
) {
  const response = await api.get<CursorPage<PostComment>>(
    `/posts/${postId}/comments/${commentPublicId}/replies`,
    { params: { limit: 20, ...(cursor ? { cursor } : {}) } },
  );
  return response.data;
}

export async function createComment(
  postId: number | string,
  content: string,
  parentPublicId?: string | null,
  imageUrl?: string | null,
) {
  const response = await api.post<PostComment>(`/posts/${postId}/comments`, {
    content,
    parentPublicId: parentPublicId ?? null,
    imageUrl: imageUrl ?? null,
  });
  return response.data;
}

export async function updateComment(
  postId: number | string,
  commentPublicId: string,
  content: string,
) {
  const response = await api.put<PostComment>(
    `/posts/${postId}/comments/${commentPublicId}`,
    { content },
  );
  return response.data;
}

export async function deleteComment(
  postId: number | string,
  commentPublicId: string,
) {
  await api.delete(`/posts/${postId}/comments/${commentPublicId}`);
}
