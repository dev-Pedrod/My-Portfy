import { api } from "../api/api";
import type { Page } from "../types/page";
import type { Post } from "../types/post";

export async function getAllPosts(query = "?sort=createdAt,desc") {
  const response = await api.get<Page<Post>>(`/posts${query}`);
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
  return api.post("/posts", data);
}

export async function updatePost(id: number, data: Post) {
  return api.put(`/posts/${id}`, data);
}
