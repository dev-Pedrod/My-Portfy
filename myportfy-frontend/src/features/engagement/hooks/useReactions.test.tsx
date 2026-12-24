import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Post } from '../../feed/types/post';
import { reactToPost, unreactToPost } from '../api/interactions';
import { useToggleReaction } from './useReactions';

vi.mock('../api/interactions', () => ({
  reactToPost: vi.fn(),
  unreactToPost: vi.fn(),
  getPostReactions: vi.fn(),
}));

const post: Post = {
  publicId: 'pub-uuid-7',
  title: 'Post',
  content: 'Conteúdo',
  reactionCount: 2,
  reactedByMe: false,
  myReactionType: null,
};

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function wrapperWithFeedCache() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  // Formato real do cache do feed (infinite query), como o useFeed
  // grava: { pages, pageParams }. Era esse formato que quebrava o
  // onMutate e impedia a reação de chegar à API.
  client.setQueryData(['feed', '', '', 'general'], {
    pages: [
      {
        content: [post],
        nextCursor: null,
        size: 1,
        numberOfElements: 1,
        first: true,
        last: true,
        empty: false,
      },
    ],
    pageParams: [undefined],
  });
  // Query vizinha sob o mesmo prefixo, sem `pages`.
  client.setQueryData(['feed', 'suggestions'], [{ username: 'alguem' }]);
  return {
    client,
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  };
}

describe('useToggleReaction', () => {
  beforeEach(() => vi.clearAllMocks());

  it('aplica otimista e desfaz quando a API falha', async () => {
    vi.mocked(reactToPost).mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => useToggleReaction(post), { wrapper });

    await act(async () => {
      await expect(result.current.toggle('LIKE')).rejects.toThrow('offline');
    });

    await waitFor(() => {
      expect(result.current.isLiked).toBe(false);
      expect(result.current.myReaction).toBeNull();
      expect(result.current.reactionCount).toBe(2);
    });
  });

  it('reconcilia com a resposta da API', async () => {
    vi.mocked(reactToPost).mockResolvedValue({
      postPublicId: 'pub-uuid-7',
      reactionCount: 5,
      reactedByMe: true,
      type: 'CLAP',
      reactionTypes: ['CLAP'],
    });
    const { result } = renderHook(() => useToggleReaction(post), { wrapper });

    await act(async () => {
      await result.current.toggle('CLAP');
    });

    expect(result.current.isLiked).toBe(true);
    expect(result.current.myReaction).toBe('CLAP');
    expect(result.current.reactionCount).toBe(5);
  });

  it('registra com o feed em cache no formato infinite', async () => {
    vi.mocked(reactToPost).mockResolvedValue({
      postPublicId: 'pub-uuid-7',
      reactionCount: 3,
      reactedByMe: true,
      type: 'LIKE',
      reactionTypes: ['LIKE'],
    });
    const { client, wrapper: feedWrapper } = wrapperWithFeedCache();
    const { result } = renderHook(() => useToggleReaction(post), {
      wrapper: feedWrapper,
    });

    await act(async () => {
      await result.current.toggle('LIKE');
    });

    expect(reactToPost).toHaveBeenCalledWith('pub-uuid-7', 'LIKE');
    const cached = client.getQueryData<{
      pages: Array<{ content: Post[] }>;
    }>(['feed', '', '', 'general']);
    expect(cached?.pages[0].content[0].reactedByMe).toBe(true);
    expect(cached?.pages[0].content[0].reactionCount).toBe(3);
    expect(client.getQueryData(['feed', 'suggestions'])).toEqual([
      { username: 'alguem' },
    ]);
  });

  it('remover sendo o único do tipo esvazia o resumo', async () => {
    vi.mocked(unreactToPost).mockResolvedValue({
      postPublicId: 'pub-uuid-7',
      reactionCount: 0,
      reactedByMe: false,
      type: 'CLAP',
      reactionTypes: [],
    });
    const mine: Post = {
      ...post,
      reactionCount: 1,
      reactedByMe: true,
      myReactionType: 'CLAP',
      reactionTypes: ['CLAP'],
    };
    const { result } = renderHook(() => useToggleReaction(mine), { wrapper });

    await act(async () => {
      await result.current.toggle('CLAP');
    });

    expect(result.current.myReaction).toBeNull();
    expect(result.current.reactionCount).toBe(0);
    expect(result.current.reactionTypes).toEqual([]);
  });

  it('trocar de tipo tira o antigo do resumo e entra o novo', async () => {
    vi.mocked(reactToPost).mockResolvedValue({
      postPublicId: 'pub-uuid-7',
      reactionCount: 3,
      reactedByMe: true,
      type: 'IDEA',
      reactionTypes: ['LIKE', 'IDEA'],
    });
    const mine: Post = {
      ...post,
      reactionCount: 3,
      reactedByMe: true,
      myReactionType: 'CLAP',
      reactionTypes: ['LIKE', 'CLAP'],
    };
    const { result } = renderHook(() => useToggleReaction(mine), { wrapper });

    await act(async () => {
      await result.current.toggle('IDEA');
    });

    expect(result.current.myReaction).toBe('IDEA');
    expect(result.current.reactionTypes).toEqual(['LIKE', 'IDEA']);
  });

  it('resumo da resposta prevalece sobre o otimista ao remover', async () => {
    // Outra pessoa também aplaudiu: o otimista tira o meu CLAP, mas a
    // resposta do servidor o mantém no resumo.
    vi.mocked(unreactToPost).mockResolvedValue({
      postPublicId: 'pub-uuid-7',
      reactionCount: 1,
      reactedByMe: false,
      type: 'CLAP',
      reactionTypes: ['CLAP'],
    });
    const mine: Post = {
      ...post,
      reactionCount: 2,
      reactedByMe: true,
      myReactionType: 'CLAP',
      reactionTypes: ['CLAP'],
    };
    const { result } = renderHook(() => useToggleReaction(mine), { wrapper });

    await act(async () => {
      await result.current.toggle('CLAP');
    });

    expect(result.current.myReaction).toBeNull();
    expect(result.current.reactionCount).toBe(1);
    expect(result.current.reactionTypes).toEqual(['CLAP']);
  });
});
