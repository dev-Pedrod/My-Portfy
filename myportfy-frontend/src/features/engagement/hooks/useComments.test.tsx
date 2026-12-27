import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { queryKeys } from '../../../shared/api/query-keys';
import { createComment, deleteComment, getReplies } from '../api/interactions';
import { ReactionQueueProvider } from '../reactions/ReactionQueueContext';
import { flushReactionQueue, resetReactionQueue } from '../reactions/queue';
import type { CommentThread, CursorPage, PostComment } from '../types';
import { useComments, type ThreadResolution } from './useComments';

vi.mock('../api/interactions', () => ({
  createComment: vi.fn(),
  deleteComment: vi.fn(),
  getComments: vi.fn(),
  getReplies: vi.fn(),
  updateComment: vi.fn(),
  uploadCommentImage: vi.fn(),
}));

vi.mock('../../../shared/api/client', () => ({
  api: { post: vi.fn() },
}));

import { api } from '../../../shared/api/client';
const batchPost = vi.mocked(api.post);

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
    myReaction: null,
    reactionSummary: [],
    replyTo: null,
    ...partial,
  };
}

type CachedComments = CursorPage<PostComment> & {
  threads?: Record<string, CommentThread>;
};

function setupPage(items: PostComment[]) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  client.setQueryData<CachedComments>(queryKeys.comments('post-3', 'recent'), {
    items,
    nextCursor: null,
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useComments('post-3', 'recent'), {
    wrapper,
  });
  const data = () =>
    client.getQueryData<CachedComments>(queryKeys.comments('post-3', 'recent'));
  return { result, client, data };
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
    <QueryClientProvider client={client}>
      <ReactionQueueProvider>{children}</ReactionQueueProvider>
    </QueryClientProvider>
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
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    resetReactionQueue();
  });

  it('remover sendo o único do tipo esvazia o resumo', async () => {
    const mine = comment({
      reactionCount: 1,
      reactedByMe: true,
      myReaction: '👏',
      reactionSummary: [{ emoji: '👏', count: 1 }],
    });
    const { result, cached } = setup(mine);

    act(() => {
      result.current.toggleReaction(mine, '👏');
    });

    expect(cached()?.myReaction).toBeNull();
    expect(cached()?.reactionCount).toBe(0);
    expect(cached()?.reactionSummary).toEqual([]);
  });

  it('trocar de tipo tira o antigo do resumo e entra o novo', async () => {
    const mine = comment({
      reactionCount: 3,
      reactedByMe: true,
      myReaction: '👏',
      reactionSummary: [
        { emoji: '❤️', count: 2 },
        { emoji: '👏', count: 1 },
      ],
    });
    const { result, cached } = setup(mine);

    act(() => {
      result.current.toggleReaction(mine, '💡');
    });

    expect(cached()?.myReaction).toBe('💡');
    expect(cached()?.reactionSummary).toEqual([
      { emoji: '❤️', count: 2 },
      { emoji: '💡', count: 1 },
    ]);
  });

  it('resumo da resposta prevalece sobre o otimista ao remover', async () => {
    // Outra pessoa também aplaudiu: o otimista tira o meu CLAP, mas o
    // resumo do lote (#788) o mantém ao reconciliar.
    batchPost.mockResolvedValue({
      data: {
        results: [
          {
            target: 'COMMENT',
            id: 'comment-10',
            status: 'APPLIED',
            commentPublicId: 'comment-10',
            reactionCount: 1,
            reactedByMe: false,
            // Contrato da #855: `type` é o meu emoji atual — nulo
            // quando a reação foi removida.
            type: null,
            reactionSummary: [{ emoji: '👏', count: 1 }],
          },
        ],
      },
    } as never);
    const mine = comment({
      reactionCount: 2,
      reactedByMe: true,
      myReaction: '👏',
      reactionSummary: [{ emoji: '👏', count: 2 }],
    });
    const { result, cached } = setup(mine);

    act(() => {
      result.current.toggleReaction(mine, '👏');
    });
    // Otimista: o meu 👏 sai da contagem, o da outra pessoa fica.
    expect(cached()?.reactionSummary).toEqual([{ emoji: '👏', count: 1 }]);

    await act(async () => {
      await flushReactionQueue();
    });

    expect(cached()?.myReaction).toBeNull();
    expect(cached()?.reactionCount).toBe(1);
    expect(cached()?.reactionSummary).toEqual([{ emoji: '👏', count: 1 }]);
  });
});

describe('useComments fio plano (#607)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    resetReactionQueue();
  });

  const root = () => comment({ publicId: 'comment-10', replyCount: 0 });
  const reply = (partial: Partial<PostComment>) =>
    comment({
      publicId: 'comment-11',
      parentPublicId: 'comment-10',
      depth: 1,
      content: '@joao resposta',
      replyTo: { username: 'joao', publicId: 'comment-10' },
      author: {
        publicId: 'user-2',
        username: 'bia',
        fullName: 'Bia',
        email: '',
      },
      ...partial,
    });

  it('criar resposta entra no fio da raiz e soma o replyCount', async () => {
    const created = reply({});
    vi.mocked(createComment).mockResolvedValue(created);
    const { result, data } = setupPage([root()]);

    await act(async () => {
      await result.current.create.mutateAsync({
        content: 'resposta',
        parentId: 'comment-10',
        parent: root(),
        imageFile: null,
        imagePreview: null,
        author: created.author!,
        tempId: 'temp-1',
      });
    });

    expect(data()?.items[0].replyCount).toBe(1);
    const thread = data()?.threads?.['comment-10'];
    expect(thread?.items).toHaveLength(1);
    expect(thread?.items[0].publicId).toBe('comment-11');
    expect(thread?.items[0].replyTo).toEqual({
      username: 'joao',
      publicId: 'comment-10',
    });
  });

  it('responder a uma resposta entra como irmã no mesmo fio', async () => {
    const first = reply({});
    const second = reply({
      publicId: 'comment-12',
      parentPublicId: 'comment-11',
      content: '@bia outra resposta',
      replyTo: { username: 'bia', publicId: 'comment-11' },
    });
    vi.mocked(createComment).mockResolvedValue(second);
    vi.mocked(getReplies).mockResolvedValue({
      items: [comment({ publicId: 'comment-10', replyCount: 1 }), first],
      nextCursor: null,
    });
    const { result, data } = setupPage([
      comment({ publicId: 'comment-10', replyCount: 1 }),
    ]);
    // Estado inicial: fio carregado com a primeira resposta.
    await act(async () => {
      await result.current.loadReplies.mutateAsync(
        comment({ publicId: 'comment-10', replyCount: 1 }),
      );
    });

    await act(async () => {
      await result.current.create.mutateAsync({
        content: 'outra resposta',
        parentId: 'comment-11',
        parent: first,
        imageFile: null,
        imagePreview: null,
        author: second.author!,
        tempId: 'temp-2',
      });
    });

    const thread = data()?.threads?.['comment-10'];
    expect(thread?.items.map((item) => item.publicId)).toEqual([
      'comment-11',
      'comment-12',
    ]);
    expect(data()?.items[0].replyCount).toBe(2);
  });

  // Regressão da #177 — coberto por este teste (auditoria #734).
  it('loadReplies descarta a raiz do fio e mescla as páginas sem duplicar', async () => {
    const first = reply({});
    const second = reply({ publicId: 'comment-12' });
    vi.mocked(getReplies)
      .mockResolvedValueOnce({
        items: [root(), first],
        nextCursor: 'cursor-2',
      })
      .mockResolvedValueOnce({
        items: [root(), first, second],
        nextCursor: null,
      });
    const { result, data } = setupPage([
      comment({ publicId: 'comment-10', replyCount: 2 }),
    ]);
    const rootComment = comment({ publicId: 'comment-10', replyCount: 2 });

    await act(async () => {
      await result.current.loadReplies.mutateAsync(rootComment);
    });
    expect(getReplies).toHaveBeenCalledWith('post-3', 'comment-10', null);
    expect(
      data()?.threads?.['comment-10']?.items.map((item) => item.publicId),
    ).toEqual(['comment-11']);
    expect(data()?.threads?.['comment-10']?.loaded).toBe(true);

    await act(async () => {
      await result.current.loadReplies.mutateAsync(rootComment);
    });
    expect(getReplies).toHaveBeenCalledWith('post-3', 'comment-10', 'cursor-2');
    expect(
      data()?.threads?.['comment-10']?.items.map((item) => item.publicId),
    ).toEqual(['comment-11', 'comment-12']);
    expect(data()?.threads?.['comment-10']?.nextCursor).toBeNull();
  });

  it('apagar resposta tira do fio e decrementa o replyCount da raiz', async () => {
    vi.mocked(deleteComment).mockResolvedValue(undefined);
    vi.mocked(getReplies).mockResolvedValue({
      items: [root(), reply({})],
      nextCursor: null,
    });
    const { result, data } = setupPage([
      comment({ publicId: 'comment-10', replyCount: 1 }),
    ]);
    await act(async () => {
      await result.current.loadReplies.mutateAsync(
        comment({ publicId: 'comment-10', replyCount: 1 }),
      );
    });

    await act(async () => {
      await result.current.remove.mutateAsync('comment-11');
    });

    expect(data()?.threads?.['comment-10']?.items).toHaveLength(0);
    expect(data()?.items[0].replyCount).toBe(0);
  });

  it('reagir numa resposta reconcilia dentro do fio', async () => {
    vi.mocked(getReplies).mockResolvedValue({
      items: [root(), reply({})],
      nextCursor: null,
    });
    const { result, data } = setupPage([
      comment({ publicId: 'comment-10', replyCount: 1 }),
    ]);
    await act(async () => {
      await result.current.loadReplies.mutateAsync(
        comment({ publicId: 'comment-10', replyCount: 1 }),
      );
    });
    const target = data()!.threads!['comment-10'].items[0];

    act(() => {
      result.current.toggleReaction(target, '❤️');
    });

    const updated = data()!.threads!['comment-10'].items[0];
    expect(updated.reactedByMe).toBe(true);
    expect(updated.myReaction).toBe('❤️');
    expect(updated.reactionCount).toBe(1);
  });
});

describe('useComments resolveThread do deep link (#650)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    resetReactionQueue();
  });

  const root = () => comment({ publicId: 'comment-10', replyCount: 1 });
  const reply = (partial: Partial<PostComment>) =>
    comment({
      publicId: 'comment-11',
      parentPublicId: 'comment-10',
      depth: 1,
      content: '@joao resposta',
      replyTo: { username: 'joao', publicId: 'comment-10' },
      author: {
        publicId: 'user-2',
        username: 'bia',
        fullName: 'Bia',
        email: '',
      },
      ...partial,
    });

  it('resolve o fio pelo id da resposta e mescla expandido', async () => {
    vi.mocked(getReplies).mockResolvedValue({
      items: [root(), reply({})],
      nextCursor: null,
    });
    const { result, data } = setupPage([root()]);

    let resolution: ThreadResolution | undefined;
    await act(async () => {
      resolution = await result.current.resolveThread('comment-11');
    });

    expect(resolution).toBe('found');
    expect(getReplies).toHaveBeenCalledWith('post-3', 'comment-11', null);
    const thread = data()?.threads?.['comment-10'];
    expect(thread?.loaded).toBe(true);
    expect(thread?.items.map((item) => item.publicId)).toEqual(['comment-11']);
    expect(data()?.items.map((item) => item.publicId)).toEqual(['comment-10']);
  });

  it('raiz fora das páginas carregadas entra no fim da lista, sem reordenar as demais', async () => {
    vi.mocked(getReplies).mockResolvedValue({
      items: [root(), reply({})],
      nextCursor: null,
    });
    const other = comment({ publicId: 'comment-99', content: 'outro' });
    const { result, data } = setupPage([other]);

    let resolution: ThreadResolution | undefined;
    await act(async () => {
      resolution = await result.current.resolveThread('comment-11');
    });

    expect(resolution).toBe('found');
    expect(data()?.items.map((item) => item.publicId)).toEqual([
      'comment-99',
      'comment-10',
    ]);
    expect(data()?.threads?.['comment-10']?.items).toHaveLength(1);
  });

  it('alvo numa página seguinte do fio pagina pela raiz até achar', async () => {
    const firstPageReply = reply({ publicId: 'comment-12' });
    const target = reply({ publicId: 'comment-13' });
    vi.mocked(getReplies)
      .mockResolvedValueOnce({
        items: [root(), firstPageReply],
        nextCursor: 'cursor-2',
      })
      .mockResolvedValueOnce({
        items: [root(), target],
        nextCursor: null,
      });
    const { result, data } = setupPage([root()]);

    let resolution: ThreadResolution | undefined;
    await act(async () => {
      resolution = await result.current.resolveThread('comment-13');
    });

    expect(resolution).toBe('found');
    expect(getReplies).toHaveBeenNthCalledWith(1, 'post-3', 'comment-13', null);
    expect(getReplies).toHaveBeenNthCalledWith(
      2,
      'post-3',
      'comment-10',
      'cursor-2',
    );
    expect(
      data()?.threads?.['comment-10']?.items.map((item) => item.publicId),
    ).toEqual(['comment-12', 'comment-13']);
  });

  it('alvo removido resolve deleted e não mescla nada', async () => {
    vi.mocked(getReplies).mockResolvedValue({
      items: [
        root(),
        reply({
          deleted: true,
          content: null,
          author: null,
          replyTo: null,
        }),
      ],
      nextCursor: null,
    });
    const { result, data } = setupPage([root()]);

    let resolution: ThreadResolution | undefined;
    await act(async () => {
      resolution = await result.current.resolveThread('comment-11');
    });

    expect(resolution).toBe('deleted');
    expect(data()?.threads?.['comment-10']).toBeUndefined();
    expect(data()?.items.map((item) => item.publicId)).toEqual(['comment-10']);
  });

  it('alvo inexistente resolve missing sem propagar o erro', async () => {
    vi.mocked(getReplies).mockRejectedValue(new Error('404'));
    const { result, data } = setupPage([root()]);

    let resolution: ThreadResolution | undefined;
    await act(async () => {
      resolution = await result.current.resolveThread('comment-404');
    });

    expect(resolution).toBe('missing');
    expect(data()?.threads?.['comment-10']).toBeUndefined();
    expect(data()?.items.map((item) => item.publicId)).toEqual(['comment-10']);
  });
});
