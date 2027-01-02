import { api, UPLOAD_TIMEOUT_MS } from '../../../shared/api/client';
import type { CursorPage, PostComment, ReactionListResponse } from '../types';

/**
 * "Quem reagiu" (#855): página de pessoas por cursor e os grupos do
 * post inteiro. `type` filtra a página por um grupo (o emoji
 * canonizado, como o servidor devolve nos grupos).
 */
export async function getPostReactions(
  postId: string,
  cursor?: string,
  type?: string,
) {
  const response = await api.get<ReactionListResponse>(
    `/posts/${postId}/reactions`,
    {
      params: {
        limit: 50,
        ...(cursor ? { cursor } : {}),
        ...(type ? { type } : {}),
      },
    },
  );
  return response.data;
}

export async function getComments(
  postId: string,
  cursor?: string | null,
  sort: 'recent' | 'relevant' = 'recent',
) {
  const response = await api.get<CursorPage<PostComment>>(
    `/posts/${postId}/comments`,
    { params: { limit: 20, sort, ...(cursor ? { cursor } : {}) } },
  );
  return response.data;
}

export async function uploadCommentImage(postId: string, image: File) {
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

export async function getReplies(
  postId: string,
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
  postId: string,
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
  postId: string,
  commentPublicId: string,
  content: string,
) {
  const response = await api.put<PostComment>(
    `/posts/${postId}/comments/${commentPublicId}`,
    { content },
  );
  return response.data;
}

export async function deleteComment(postId: string, commentPublicId: string) {
  await api.delete(`/posts/${postId}/comments/${commentPublicId}`);
}
