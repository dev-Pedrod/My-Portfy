import { api } from "../api/api";
import type { Page } from "../types/page";
import type { Post } from "../types/post";

export type GetPostsParams = {
  /** Termo de busca textual (título/conteúdo/descrição/autor). */
  search?: string;
  /** Categoria real do back-end, quando conhecida. */
  categoryId?: number;
};

/**
 * Lista publicações. Busca e categoria vão como query params para a
 * API filtrar no servidor; se uma versão antiga da API ignorar os
 * params, o feed ainda filtra no client com os mesmos critérios.
 */
export async function getAllPosts(params: GetPostsParams = {}) {
  const search = params.search?.trim();
  const response = await api.get<Page<Post>>("/posts", {
    params: {
      sort: "createdAt,desc",
      ...(search ? { search } : {}),
      ...(params.categoryId !== undefined
        ? { categoryId: params.categoryId }
        : {}),
    },
  });
  return response.data;
}

export async function deletePost(id: number) {
  return api.delete(`/posts/${id}`);
}

export async function deletePostImage(id: number) {
  return api.delete(`/posts/delete-image/${id}`);
}

export async function uploadPostImage(id: number, image: Blob) {
  const formData = new FormData();
  formData.append("file", image);
  return api.post(`/posts/upload-image/${id}`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
}

export async function createPost(data: Post) {
  // Contrato: 201 com o id criado no corpo e Location /posts/{id}.
  return api.post<number>("/posts", data);
}

export async function updatePost(id: number, data: Post) {
  return api.put(`/posts/${id}`, data);
}
