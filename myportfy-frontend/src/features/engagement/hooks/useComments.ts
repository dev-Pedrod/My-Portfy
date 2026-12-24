import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { queryKeys } from '../../../shared/api/query-keys';
import type { User } from '../../../shared/types/user';
import {
  createComment,
  deleteComment,
  getComments,
  getReplies,
  reactToComment,
  unreactToComment,
  updateComment,
  uploadCommentImage,
} from '../api/interactions';
import {
  nextReactionTypes,
  type CursorPage,
  type PostComment,
  type ReactionType,
} from '../types';

export type CommentSort = 'recent' | 'relevant';

type CommentsData = CursorPage<PostComment>;

function insertComment(
  items: PostComment[],
  comment: PostComment,
): PostComment[] {
  if (!comment.parentPublicId) return [...items, comment];
  return items.map((item) =>
    item.publicId === comment.parentPublicId
      ? {
          ...item,
          replyCount: item.replyCount + 1,
          replies: [...item.replies, comment],
        }
      : { ...item, replies: insertComment(item.replies, comment) },
  );
}

function replaceComment(
  items: PostComment[],
  tempId: string,
  created: PostComment,
): PostComment[] {
  return items.map((item) =>
    item.publicId === tempId
      ? { ...created, replies: item.replies }
      : { ...item, replies: replaceComment(item.replies, tempId, created) },
  );
}

function removeComment(items: PostComment[], id: string): PostComment[] {
  return items
    .filter((item) => item.publicId !== id)
    .map((item) => ({
      ...item,
      replyCount: item.replies.some((reply) => reply.publicId === id)
        ? Math.max(0, item.replyCount - 1)
        : item.replyCount,
      replies: removeComment(item.replies, id),
    }));
}

function patchComment(
  items: PostComment[],
  id: string,
  patch: Partial<PostComment>,
): PostComment[] {
  return items.map((item) =>
    item.publicId === id
      ? { ...item, ...patch }
      : { ...item, replies: patchComment(item.replies, id, patch) },
  );
}

export type CreateCommentInput = {
  content: string;
  parentId: string | null;
  parent: PostComment | null;
  imageFile: File | null;
  imagePreview: string | null;
  author: User;
};

/**
 * Comentários de um post com cache por ordenação. Criar é otimista
 * (aparece na hora, troca pelo criado, desfaz se falhar); editar,
 * apagar e reagir reconciliam com a API sem recarregar a tela.
 */
export function useComments(postId: string, sort: CommentSort) {
  const queryClient = useQueryClient();
  const key = queryKeys.comments(postId, sort);

  const query = useQuery({
    queryKey: key,
    queryFn: () => getComments(postId, null, sort),
    staleTime: 15_000,
  });

  const setData = useCallback(
    (updater: (data: CommentsData) => CommentsData) => {
      queryClient.setQueryData<CommentsData>(key, (data) =>
        data ? updater(data) : data,
      );
    },
    // key muda com postId/sort; a identidade do array é nova a cada
    // render, então dependemos dos valores que a compõem.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [queryClient, postId, sort],
  );

  const create = useMutation({
    mutationFn: async (input: CreateCommentInput & { tempId: string }) => {
      const imageUrl = input.imageFile
        ? await uploadCommentImage(postId, input.imageFile)
        : null;
      return createComment(postId, input.content, input.parentId, imageUrl);
    },
    onMutate: (input) => {
      const optimistic: PostComment = {
        publicId: input.tempId,
        postPublicId: '',
        parentPublicId: input.parentId,
        depth: input.parent ? input.parent.depth + 1 : 0,
        content: input.content || null,
        imageUrl: input.imagePreview,
        author: input.author,
        createdAt: new Date().toISOString(),
        editedAt: null,
        deleted: false,
        replyCount: 0,
        reactionCount: 0,
        reactedByMe: false,
        myReactionType: null,
        reactionTypes: [],
        replies: [],
      };
      setData((data) => ({
        ...data,
        items: insertComment(data.items, optimistic),
      }));
    },
    onSuccess: (created, input) => {
      setData((data) => ({
        ...data,
        items: replaceComment(data.items, input.tempId, created),
      }));
    },
    onError: (_error, input) => {
      setData((data) => ({
        ...data,
        items: removeComment(data.items, input.tempId),
      }));
    },
  });

  const update = useMutation({
    mutationFn: ({ id, content }: { id: string; content: string }) =>
      updateComment(postId, id, content),
    onSuccess: (updated) => {
      setData((data) => ({
        ...data,
        items: patchComment(data.items, updated.publicId, updated),
      }));
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteComment(postId, id),
    onSuccess: (_data, id) => {
      setData((data) => ({
        ...data,
        items: removeComment(data.items, id),
      }));
    },
  });

  const toggleReaction = useMutation({
    mutationFn: ({
      comment,
      type,
    }: {
      comment: PostComment;
      type: ReactionType;
    }) =>
      comment.myReactionType === type
        ? unreactToComment(postId, comment.publicId)
        : reactToComment(postId, comment.publicId, type),
    onMutate: ({ comment, type }) => {
      const removing = comment.myReactionType === type;
      const nextCount = Math.max(
        0,
        comment.reactionCount +
          (removing ? -1 : comment.myReactionType ? 0 : 1),
      );
      setData((data) => ({
        ...data,
        items: patchComment(data.items, comment.publicId, {
          reactedByMe: !removing,
          myReactionType: removing ? null : type,
          reactionCount: nextCount,
          reactionTypes: nextReactionTypes(
            comment.reactionTypes,
            comment.myReactionType,
            removing ? null : type,
            nextCount,
          ),
        }),
      }));
      return { previous: comment };
    },
    onSuccess: (result, { comment }) => {
      // O resumo da resposta é autoritativo: reflete a mutação já
      // persistida, inclusive tipos de outras pessoas.
      setData((data) => ({
        ...data,
        items: patchComment(data.items, comment.publicId, {
          reactedByMe: result.reactedByMe,
          myReactionType: result.reactedByMe ? result.type : null,
          reactionCount: result.reactionCount,
          reactionTypes: result.reactionTypes,
        }),
      }));
    },
    onError: (_error, _input, context) => {
      if (!context) return;
      const { previous } = context;
      setData((data) => ({
        ...data,
        items: patchComment(data.items, previous.publicId, {
          reactedByMe: previous.reactedByMe,
          myReactionType: previous.myReactionType,
          reactionCount: previous.reactionCount,
          reactionTypes: previous.reactionTypes,
        }),
      }));
    },
  });

  const loadMore = useMutation({
    mutationFn: async () => {
      const cursor = queryClient.getQueryData<CommentsData>(key)?.nextCursor;
      if (!cursor) return null;
      return getComments(postId, cursor, sort);
    },
    onSuccess: (page) => {
      if (!page) return;
      setData((data) => ({
        items: [...data.items, ...page.items],
        nextCursor: page.nextCursor,
      }));
    },
  });

  const loadReplies = useMutation({
    mutationFn: (comment: PostComment) =>
      getReplies(postId, comment.publicId, comment.repliesNextCursor),
    onSuccess: (page, comment) => {
      const seen = new Set(comment.replies.map((reply) => reply.publicId));
      const replies = [
        ...comment.replies,
        ...page.items.filter((reply) => !seen.has(reply.publicId)),
      ];
      setData((data) => ({
        ...data,
        items: patchComment(data.items, comment.publicId, {
          replies,
          repliesNextCursor: page.nextCursor,
        }),
      }));
    },
  });

  return {
    query,
    create,
    update,
    remove,
    toggleReaction,
    loadMore,
    loadReplies,
  };
}
