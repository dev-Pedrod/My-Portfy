import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { useEffect, useState, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '../../../shared/api/client';
import type { Post } from '../../feed/types/post';
import { flushReactionQueue, resetReactionQueue } from '../reactions/queue';
import { useToggleReaction } from './useReactions';

vi.mock('../api/interactions', () => ({
  getPostReactions: vi.fn(),
}));

vi.mock('../../../shared/api/client', () => ({
  api: { post: vi.fn() },
}));

const batchPost = vi.mocked(api.post);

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
  // grava: { pages, pageParams }.
  client.setQueryData(['feed', '', '', 'general'], {
    pages: [
      {
        content: [post],
        nextCursor: null,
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

function batchSummary(overrides: Record<string, unknown> = {}) {
  return {
    data: {
      results: [
        {
          target: 'POST',
          id: 'pub-uuid-7',
          status: 'APPLIED',
          postPublicId: 'pub-uuid-7',
          reactionCount: 3,
          reactedByMe: true,
          type: 'LIKE',
          reactionTypes: ['LIKE'],
          ...overrides,
        },
      ],
    },
  } as never;
}

describe('useToggleReaction (#788)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    resetReactionQueue();
    batchPost.mockResolvedValue({ data: { results: [] } } as never);
  });

  it('clique é síncrono e otimista: não espera a rede', () => {
    const { result } = renderHook(() => useToggleReaction(post), { wrapper });

    act(() => {
      result.current.toggle('LIKE');
    });

    expect(result.current.isLiked).toBe(true);
    expect(result.current.myReaction).toBe('LIKE');
    expect(result.current.reactionCount).toBe(3);
    // Nada foi enviado ainda: o lote sai no ritmo da fila.
    expect(batchPost).not.toHaveBeenCalled();
  });

  it('reconcilia com o resumo autoritativo quando o lote volta', async () => {
    batchPost.mockResolvedValue(
      batchSummary({ reactionCount: 5, type: 'CLAP', reactionTypes: ['CLAP'] }),
    );
    const { result } = renderHook(() => useToggleReaction(post), { wrapper });

    act(() => {
      result.current.toggle('CLAP');
    });
    await act(async () => {
      await flushReactionQueue();
    });

    expect(result.current.isLiked).toBe(true);
    expect(result.current.myReaction).toBe('CLAP');
    expect(result.current.reactionCount).toBe(5);
  });

  it('descarte definitivo do lote reverte em silêncio', async () => {
    batchPost.mockResolvedValue({
      data: {
        results: [
          {
            target: 'POST',
            id: 'pub-uuid-7',
            status: 'DISCARDED',
            code: 'TARGET_NOT_FOUND',
          },
        ],
      },
    } as never);
    const { result } = renderHook(() => useToggleReaction(post), { wrapper });

    act(() => {
      result.current.toggle('LIKE');
    });
    expect(result.current.reactionCount).toBe(3);

    await act(async () => {
      await flushReactionQueue();
    });

    expect(result.current.isLiked).toBe(false);
    expect(result.current.myReaction).toBeNull();
    expect(result.current.reactionCount).toBe(2);
  });

  it('falha transitória do lote mantém o otimista', async () => {
    batchPost.mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => useToggleReaction(post), { wrapper });

    act(() => {
      result.current.toggle('LIKE');
    });
    await act(async () => {
      await flushReactionQueue();
    });

    expect(result.current.myReaction).toBe('LIKE');
    expect(result.current.reactionCount).toBe(3);
  });

  it('espelha o otimista no cache do feed em formato infinite', () => {
    const { client, wrapper: feedWrapper } = wrapperWithFeedCache();
    const { result } = renderHook(() => useToggleReaction(post), {
      wrapper: feedWrapper,
    });

    act(() => {
      result.current.toggle('LIKE');
    });

    const cached = client.getQueryData<{
      pages: Array<{ content: Post[] }>;
    }>(['feed', '', '', 'general']);
    expect(cached?.pages[0].content[0].reactedByMe).toBe(true);
    expect(cached?.pages[0].content[0].reactionCount).toBe(3);
    expect(client.getQueryData(['feed', 'suggestions'])).toEqual([
      { username: 'alguem' },
    ]);
  });

  it('contador não realimenta o próprio overlay pelo cache (#807)', async () => {
    const { client, wrapper: feedWrapper } = wrapperWithFeedCache();
    // Composição real do feed: o post que o componente recebe NASCE
    // do cache — o mesmo cache que o efeito de exibição alimenta com
    // o valor otimista. Sem a guarda de adoção com pendente, cada
    // ciclo somava o delta de novo e o contador subia sem parar.
    const usePostFromCache = () => {
      const [cachedPost, setCachedPost] = useState(post);
      useEffect(
        () =>
          client.getQueryCache().subscribe(() => {
            const data = client.getQueryData<{
              pages: Array<{ content: Post[] }>;
            }>(['feed', '', '', 'general']);
            const fresh = data?.pages[0].content[0];
            if (fresh) setCachedPost(fresh);
          }),
        [client],
      );
      return useToggleReaction(cachedPost);
    };
    const { result } = renderHook(usePostFromCache, {
      wrapper: feedWrapper,
    });

    act(() => {
      result.current.toggle('LIKE');
    });
    // Deixa os efeitos girarem várias rodadas: o número tem que
    // ficar estável em base+1, na tela e no cache.
    for (let i = 0; i < 5; i++) {
      await act(async () => {});
    }

    expect(result.current.reactionCount).toBe(3);
    const cached = client.getQueryData<{
      pages: Array<{ content: Post[] }>;
    }>(['feed', '', '', 'general']);
    expect(cached?.pages[0].content[0].reactionCount).toBe(3);

    // E ao confirmar o lote, assenta no resumo autoritativo.
    batchPost.mockResolvedValue(batchSummary({ reactionCount: 3 }));
    await act(async () => {
      await flushReactionQueue();
    });
    expect(result.current.reactionCount).toBe(3);
  });

  it('remover sendo o único do tipo esvazia o resumo', () => {
    const mine: Post = {
      ...post,
      reactionCount: 1,
      reactedByMe: true,
      myReactionType: 'CLAP',
      reactionTypes: ['CLAP'],
    };
    const { result } = renderHook(() => useToggleReaction(mine), { wrapper });

    act(() => {
      result.current.toggle('CLAP');
    });

    expect(result.current.myReaction).toBeNull();
    expect(result.current.reactionCount).toBe(0);
    expect(result.current.reactionTypes).toEqual([]);
  });

  it('trocar de tipo tira o antigo do resumo e entra o novo', () => {
    const mine: Post = {
      ...post,
      reactionCount: 3,
      reactedByMe: true,
      myReactionType: 'CLAP',
      reactionTypes: ['LIKE', 'CLAP'],
    };
    const { result } = renderHook(() => useToggleReaction(mine), { wrapper });

    act(() => {
      result.current.toggle('IDEA');
    });

    expect(result.current.myReaction).toBe('IDEA');
    expect(result.current.reactionTypes).toEqual(['LIKE', 'IDEA']);
  });

  it('descarte (STALE) com o post nascido do cache reverte e assenta, sem loop (#830)', async () => {
    const { client, wrapper: feedWrapper } = wrapperWithFeedCache();
    // Composição real do feed: o post que o componente recebe NASCE
    // do cache — o mesmo cache que o efeito de exibição alimenta com
    // o valor otimista. Quando o lote volta descartado, a fila
    // reverte e o pendente limpa, mas o cache ainda guarda o
    // otimista nesse instante: sem a guarda do eco, o efeito de
    // adoção lia o otimista como "servidor", o efeito de exibição
    // regravava o valor revertido, e os dois se perseguiam em loop
    // infinito de render — a barra piscando entre reagido/não
    // reagido e a página branca do relato do #830.
    let forwarded = 0;
    const usePostFromCache = () => {
      const [cachedPost, setCachedPost] = useState(post);
      useEffect(
        () =>
          client.getQueryCache().subscribe(() => {
            // Freio do harness: se o loop disparar, o ciclo externo
            // para de alimentar a prop e o teste reprova na contagem
            // em vez de travar o worker.
            if (forwarded >= 30) return;
            const data = client.getQueryData<{
              pages: Array<{ content: Post[] }>;
            }>(['feed', '', '', 'general']);
            const fresh = data?.pages[0].content[0];
            if (fresh) {
              forwarded += 1;
              setCachedPost(fresh);
            }
          }),
        [client],
      );
      return useToggleReaction(cachedPost);
    };
    const { result } = renderHook(usePostFromCache, {
      wrapper: feedWrapper,
    });

    // Rajada de toques: aplica, troca de tipo e volta para curtir.
    act(() => {
      result.current.toggle('LIKE');
      result.current.toggle('CLAP');
      result.current.toggle('LIKE');
    });
    expect(result.current.myReaction).toBe('LIKE');
    expect(result.current.reactionCount).toBe(3);

    // O lote volta descartado (STALE — o reenvio do item após o
    // keepalive do pagehide é descartado pelo carimbo, por desenho):
    // a fila reverte aquele alvo, em silêncio.
    batchPost.mockResolvedValue({
      data: {
        results: [
          {
            target: 'POST',
            id: 'pub-uuid-7',
            status: 'DISCARDED',
            code: 'STALE',
          },
        ],
      },
    } as never);
    await act(async () => {
      await flushReactionQueue();
    });
    // Rodadas de efeitos: o estado tem que ASSENTAR no revertido.
    for (let i = 0; i < 5; i++) {
      await act(async () => {});
    }

    expect(result.current.myReaction).toBeNull();
    expect(result.current.reactionCount).toBe(2);
    expect(forwarded).toBeLessThan(30);
    const cached = client.getQueryData<{
      pages: Array<{ content: Post[] }>;
    }>(['feed', '', '', 'general']);
    expect(cached?.pages[0].content[0].reactionCount).toBe(2);
    expect(cached?.pages[0].content[0].myReactionType).toBeNull();
  });

  it('rajada de cliques colapsa: reagir e desfazer não gera tráfego', async () => {
    const { result } = renderHook(() => useToggleReaction(post), { wrapper });

    act(() => {
      result.current.toggle('LIKE');
      result.current.toggle('CLAP');
      result.current.toggle('CLAP');
    });

    expect(result.current.myReaction).toBeNull();
    expect(result.current.reactionCount).toBe(2);
    await act(async () => {
      await flushReactionQueue();
    });
    expect(batchPost).not.toHaveBeenCalled();
  });
});
