import { useMutation, useQueryClient } from '@tanstack/react-query';

import {
  addPostImage,
  createPost,
  deletePost,
  deletePostImage,
  removePostImage,
  reorderPostImages,
  updatePost,
  updatePostImageFrame,
  type PostImageFramePayload,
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
    mutationFn: ({ id, post }: { id: string; post: Post }) =>
      updatePost(id, post),
    onSuccess: invalidate,
  });
}

export function useDeletePost() {
  const invalidate = useInvalidateFeedOnSuccess();
  return useMutation({
    mutationFn: (id: string) => deletePost(id),
    onSuccess: invalidate,
  });
}

function useInvalidatePostOnSuccess() {
  const queryClient = useQueryClient();
  return (_data: unknown, { postId }: { postId: string }) => {
    void queryClient.invalidateQueries({ queryKey: ['feed'] });
    void queryClient.invalidateQueries({
      queryKey: queryKeys.post(postId),
    });
  };
}

export function useAddPostImage() {
  const invalidate = useInvalidatePostOnSuccess();
  return useMutation({
    mutationFn: ({ postId, image }: { postId: string; image: File }) =>
      addPostImage(postId, image),
    // O upload acontece depois da criação do post (precisa do id):
    // sem invalidar aqui, a imagem só aparecia ao recarregar a página.
    onSuccess: invalidate,
  });
}

export function useRemovePostImage() {
  const invalidate = useInvalidatePostOnSuccess();
  return useMutation({
    mutationFn: ({ postId, imageId }: { postId: string; imageId: string }) =>
      removePostImage(postId, imageId),
    onSuccess: invalidate,
  });
}

export function useReorderPostImages() {
  const invalidate = useInvalidatePostOnSuccess();
  return useMutation({
    mutationFn: ({
      postId,
      imageIds,
    }: {
      postId: string;
      imageIds: string[];
    }) => reorderPostImages(postId, imageIds),
    onSuccess: invalidate,
  });
}

export function useUpdatePostImageFrame() {
  const invalidate = useInvalidatePostOnSuccess();
  return useMutation({
    mutationFn: ({
      postId,
      imageId,
      frame,
    }: {
      postId: string;
      imageId: string;
      frame: PostImageFramePayload;
    }) => updatePostImageFrame(postId, imageId, frame),
    onSuccess: invalidate,
  });
}

export function useDeletePostImage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deletePostImage(id),
    onSuccess: (_data, id) => {
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.post(id) });
    },
  });
}
