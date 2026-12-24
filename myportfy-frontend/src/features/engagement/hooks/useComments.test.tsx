import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { queryKeys } from '../../../shared/api/query-keys';
import { reactToComment, unreactToComment } from '../api/interactions';
import type { CursorPage, PostComment } from '../types';
import { useComments } from './useComments';

vi.mock('../api/interactions', () => ({
  createComment: vi.fn(),
  deleteComment: vi.fn(),
  getComments: vi.fn(),
  getReplies: vi.fn(),
  reactToComment: vi.fn(),
  unreactToComment: vi.fn(),
  updateComment: vi.fn(),
  uploadCommentImage: vi.fn(),
}));

function comment(partial: Partial<PostComment>): PostComment {
  return {
    publicId: 'comment-10',
    postPublicId: 'post-3',
    parentPublicId: null,
    depth: 0,
    content: 'pai',
    imageUrl: null,
    author: {
      publicId: 'user-1',
      username: 'joao',
      fullName: 'João',
      email: '',
    },
    createdAt: '2026-12-18T20:00:00Z',
    editedAt: null,
    deleted: false,
    replyCount: 0,
    reactionCount: 0,
    reactedByMe: false,
    myReactionType: null,
    reactionTypes: [],
    replies: [],
    ...partial,
  };
}

function setup(initial: PostComment) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  client.setQueryData<CursorPage<PostComment>>(
    queryKeys.comments('post-3', 'recent'),
    { items: [initial], nextCursor: null },
  );
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useComments('post-3', 'recent'), {
    wrapper,
  });
  const cached = () =>
    client.getQueryData<CursorPage<PostComment>>(
      queryKeys.comments('post-3', 'recent'),
    )?.items[0];
  return { result, cached };
}

describe('useComments toggleReaction', () => {
  beforeEach(() => vi.clearAllMocks());

  it('remover sendo o único do tipo esvazia o resumo', async () => {
    vi.mocked(unreactToComment).mockResolvedValue({
      commentPublicId: 'comment-10',
      reactionCount: 0,
      reactedByMe: false,
      type: 'CLAP',
      reactionTypes: [],
    });
    const mine = comment({
      reactionCount: 1,
      reactedByMe: true,
      myReactionType: 'CLAP',
      reactionTypes: ['CLAP'],
    });
    const { result, cached } = setup(mine);

    await act(async () => {
      await result.current.toggleReaction.mutateAsync({
        comment: mine,
        type: 'CLAP',
      });
    });

    expect(cached()?.myReactionType).toBeNull();
    expect(cached()?.reactionCount).toBe(0);
    expect(cached()?.reactionTypes).toEqual([]);
  });

  it('trocar de tipo tira o antigo do resumo e entra o novo', async () => {
    vi.mocked(reactToComment).mockResolvedValue({
      commentPublicId: 'comment-10',
      reactionCount: 3,
      reactedByMe: true,
      type: 'IDEA',
      reactionTypes: ['LIKE', 'IDEA'],
    });
    const mine = comment({
      reactionCount: 3,
      reactedByMe: true,
      myReactionType: 'CLAP',
      reactionTypes: ['LIKE', 'CLAP'],
    });
    const { result, cached } = setup(mine);

    await act(async () => {
      await result.current.toggleReaction.mutateAsync({
        comment: mine,
        type: 'IDEA',
      });
    });

    expect(cached()?.myReactionType).toBe('IDEA');
    expect(cached()?.reactionTypes).toEqual(['LIKE', 'IDEA']);
  });

  it('resumo da resposta prevalece sobre o otimista ao remover', async () => {
    // Outra pessoa também aplaudiu: o otimista tira o meu CLAP, mas a
    // resposta do servidor o mantém no resumo.
    vi.mocked(unreactToComment).mockResolvedValue({
      commentPublicId: 'comment-10',
      reactionCount: 1,
      reactedByMe: false,
      type: 'CLAP',
      reactionTypes: ['CLAP'],
    });
    const mine = comment({
      reactionCount: 2,
      reactedByMe: true,
      myReactionType: 'CLAP',
      reactionTypes: ['CLAP'],
    });
    const { result, cached } = setup(mine);

    await act(async () => {
      await result.current.toggleReaction.mutateAsync({
        comment: mine,
        type: 'CLAP',
      });
    });

    expect(cached()?.myReactionType).toBeNull();
    expect(cached()?.reactionCount).toBe(1);
    expect(cached()?.reactionTypes).toEqual(['CLAP']);
  });
});
