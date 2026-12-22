import { useMutation, useQueryClient } from '@tanstack/react-query';

import {
  createPost,
  deletePost,
  deletePostImage,
  updatePost,
  uploadPostImage,
} from '../api/posts';
import { queryKeys } from '../../../shared/api/query-keys';
import type { Post } from '../types/post';

function useInvalidateFeedOnSuccess() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ['feed'] });
  };
}

export function useCreatePost() {
  const invalidate = useInvalidateFeedOnSuccess();
  return useMutation({
    mutationFn: (post: Post) => createPost(post),
    onSuccess: invalidate,
  });
}

export function useUpdatePost() {
  const invalidate = useInvalidateFeedOnSuccess();
  return useMutation({
    mutationFn: ({ id, post }: { id: number; post: Post }) =>
      updatePost(id, post),
    onSuccess: invalidate,
  });
}

export function useDeletePost() {
  const invalidate = useInvalidateFeedOnSuccess();
  return useMutation({
    mutationFn: (id: number) => deletePost(id),
    onSuccess: invalidate,
  });
}

export function useUploadPostImage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, image }: { id: number; image: File }) =>
      uploadPostImage(id, image),
    // O upload acontece depois da criação do post (precisa do id):
    // sem invalidar aqui, a imagem só aparecia ao recarregar a página.
    onSuccess: (_data, { id }) => {
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.post(id) });
    },
  });
}

export function useDeletePostImage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deletePostImage(id),
    onSuccess: (_data, id) => {
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.post(id) });
    },
  });
}
