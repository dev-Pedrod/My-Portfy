import { api, UPLOAD_TIMEOUT_MS } from '../../../shared/api/client';
import type { FeedPage } from '../../../shared/types/feed-page';
import type { Post } from '../types/post';

export type GetPostsParams = {
  /** Termo de busca textual (título/conteúdo/descrição/autor). */
  search?: string;
  /** Categoria real do back-end, quando conhecida. */
  categoryId?: number;
  /** Nome da categoria (link de #hashtag). */
  category?: string;
  /** Cursor da próxima página (nextCursor da resposta anterior). */
  cursor?: string;
  size?: number;
  /** Escopo do feed: geral (padrão) ou seguindo (exige login). */
  scope?: 'general' | 'following';
  /** Ordenação: mais recentes (padrão) ou relevância. */
  sort?: 'recent' | 'relevant';
};

/**
 * Lista publicações. Busca e categoria vão como query params para a
 * API filtrar no servidor; se uma versão antiga da API ignorar os
 * params, o feed ainda filtra no client com os mesmos critérios.
 */
export async function getAllPosts(params: GetPostsParams = {}) {
  const search = params.search?.trim();
  const response = await api.get<FeedPage<Post>>('/posts', {
    params: {
      ...(search ? { search } : {}),
      ...(params.categoryId !== undefined
        ? { categoryId: params.categoryId }
        : {}),
      ...(params.category ? { category: params.category } : {}),
      ...(params.cursor ? { cursor: params.cursor } : {}),
      ...(params.size !== undefined ? { size: params.size } : {}),
      ...(params.scope ? { scope: params.scope } : {}),
      ...(params.sort ? { sort: params.sort } : {}),
    },
  });
  return response.data;
}

/**
 * Detalhe de uma publicação (modal compartilhável /post/:id).
 * A leitura usa o identificador público (publicId) quando o chamador
 * o tem; a API também aceita o id numérico (#474).
 */
export async function getPostById(id: number | string) {
  const response = await api.get<Post>(`/posts/${id}`);
  return response.data;
}

export async function deletePost(id: number) {
  return api.delete(`/posts/${id}`);
}

export async function deletePostImage(id: number) {
  return api.delete(`/posts/delete-image/${id}`);
}

export async function uploadPostImage(id: number, image: File) {
  // O arquivo original sobe como está (#523): a resolução real fica
  // guardada no provedor e a entrega por contexto deriva o tamanho
  // de exibição a partir da URL salva.
  const formData = new FormData();
  formData.append('file', image);
  return api.post(`/posts/upload-image/${id}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: UPLOAD_TIMEOUT_MS,
  });
}

export async function createPost(data: Post) {
  // Contrato: 201 com o id criado no corpo e Location /posts/{id}.
  return api.post<number>('/posts', data);
}

export async function updatePost(id: number, data: Post) {
  return api.put(`/posts/${id}`, data);
}
