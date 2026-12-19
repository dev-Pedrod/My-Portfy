import { useMutation, useQueryClient } from "@tanstack/react-query";

import { resendConfirmationEmail } from "../../auth/api/auth";
import {
  createPost,
  deletePost,
  deletePostImage,
  updatePost,
  uploadPostImage,
} from "../api/posts";
import type { Post } from "../types/post";

function useInvalidateFeedOnSuccess() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["feed"] });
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
  return useMutation({
    mutationFn: ({ id, image }: { id: number; image: File }) =>
      uploadPostImage(id, image),
  });
}

export function useDeletePostImage() {
  return useMutation({
    mutationFn: (id: number) => deletePostImage(id),
  });
}

export function useResendConfirmationEmail() {
  return useMutation({
    mutationFn: () => resendConfirmationEmail(),
  });
}
