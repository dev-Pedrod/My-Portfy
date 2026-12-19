import { api } from "../shared/api/client";
import type {
  AppNotification,
  CursorPage,
  PostComment,
  ReactionResponse,
  ReactionType,
  ReactionUser,
} from "../types/interaction";

export async function reactToPost(
  postId: number,
  type: ReactionType = "LIGHTNING",
) {
  const response = await api.put<ReactionResponse>(
    `/posts/${postId}/reactions/me`,
    { type },
  );
  return response.data;
}

export async function getPostReactions(postId: number) {
  const response = await api.get<CursorPage<ReactionUser>>(
    `/posts/${postId}/reactions`,
    { params: { limit: 50 } },
  );
  return response.data;
}

export async function unreactToPost(postId: number) {
  const response = await api.delete<ReactionResponse>(
    `/posts/${postId}/reactions/me`,
    { params: { type: "LIGHTNING" } },
  );
  return response.data;
}

export async function getComments(
  postId: number,
  cursor?: string | null,
  sort: "recent" | "relevant" = "recent",
) {
  const response = await api.get<CursorPage<PostComment>>(
    `/posts/${postId}/comments`,
    { params: { limit: 20, sort, ...(cursor ? { cursor } : {}) } },
  );
  return response.data;
}

export async function uploadCommentImage(postId: number, image: File) {
  const { assertGifWithinLimits, compressImage } = await import(
    "../shared/lib/image-compression"
  );
  // Comentário exibe a imagem em no máximo ~360px CSS; 800px cobre
  // retina com margem e economiza banda/armazenamento. GIF animado
  // não é reencodado, mas precisa caber nos limites de peso/tamanho.
  await assertGifWithinLimits(image);
  const prepared = await compressImage(image, {
    maxDimension: 800,
    skipMaxBytes: 150 * 1024,
  });
  const formData = new FormData();
  formData.append("file", prepared);
  const response = await api.post<{ url: string }>(
    `/posts/${postId}/comments/upload-image`,
    formData,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  return response.data.url;
}

export async function reactToComment(
  postId: number,
  commentId: number,
  type: ReactionType = "LIGHTNING",
) {
  const response = await api.put<{
    commentId: number;
    reactionCount: number;
    reactedByMe: boolean;
    type: ReactionType;
  }>(`/posts/${postId}/comments/${commentId}/reactions/me`, { type });
  return response.data;
}

export async function unreactToComment(postId: number, commentId: number) {
  const response = await api.delete<{
    commentId: number;
    reactionCount: number;
    reactedByMe: boolean;
    type: ReactionType;
  }>(`/posts/${postId}/comments/${commentId}/reactions/me`);
  return response.data;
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
