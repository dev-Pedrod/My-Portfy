import { api, UPLOAD_TIMEOUT_MS } from '../../../shared/api/client';
import type { FeedPage } from '../../../shared/types/feed-page';
import type { Post, PostImage } from '../types/post';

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
 * Detalhe de uma publicação (modal compartilhável /post/:id), pelo
 * identificador público (#569).
 */
export async function getPostById(id: string) {
  const response = await api.get<Post>(`/posts/${id}`);
  return response.data;
}

export async function deletePost(id: string) {
  return api.delete(`/posts/${id}`);
}

export async function deletePostImage(id: string) {
  return api.delete(`/posts/delete-image/${id}`);
}

/**
 * Adiciona uma imagem ao fim da galeria do post (#559) e devolve a
 * imagem criada, com o publicId dela. O arquivo original sobe como
 * está (#523): a resolução real fica guardada no provedor e a
 * entrega por contexto deriva o tamanho de exibição da URL salva.
 */
export async function addPostImage(id: string, image: File) {
  const formData = new FormData();
  formData.append('file', image);
  return api.post<PostImage>(`/posts/${id}/images`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: UPLOAD_TIMEOUT_MS,
  });
}

/** Remove uma imagem da galeria pelo publicId dela (#559). */
export async function removePostImage(postId: string, imageId: string) {
  return api.delete(`/posts/${postId}/images/${imageId}`);
}

/**
 * Reordena a galeria do post (#559): o corpo carrega os publicIds na
 * ordem desejada e precisa ser exatamente o conjunto atual das
 * imagens do post (senão o back responde 422). Devolve a galeria já
 * ordenada.
 */
export async function reorderPostImages(postId: string, imageIds: string[]) {
  return api.put<PostImage[]>(`/posts/${postId}/images/order`, { imageIds });
}

/** Corpo do ajuste de exibição de uma foto (#1014). */
export type PostImageFramePayload = {
  focusX: number;
  focusY: number;
  scale: number;
  /** Retângulo do corte do post aberto; `null` limpa o corte. */
  detailCrop: {
    x: number;
    y: number;
    width: number;
    height: number;
  } | null;
};

/**
 * Grava o ajuste de exibição de uma foto (#1014): enquadramento do
 * feed (foco/escala) e corte do post aberto, numa chamada por foto
 * ajustada, depois do upload/reordenação da galeria. Devolve a
 * imagem já com o ajuste aplicado.
 */
export async function updatePostImageFrame(
  postId: string,
  imageId: string,
  frame: PostImageFramePayload,
) {
  return api.patch<PostImage>(
    `/posts/${postId}/images/${imageId}/frame`,
    frame,
  );
}

export async function createPost(data: Post) {
  // Contrato: 201 com o publicId criado no corpo e na Location.
  return api.post<string>('/posts', data);
}

export async function updatePost(id: string, data: Post) {
  return api.put(`/posts/${id}`, data);
}
