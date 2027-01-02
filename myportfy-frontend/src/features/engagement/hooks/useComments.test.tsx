import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { queryKeys } from '../../../shared/api/query-keys';
import type { User } from '../../../shared/types/user';
import { createComment, deleteComment, getReplies } from '../api/interactions';
import { ReactionQueueProvider } from '../reactions/ReactionQueueContext';
import {
  flushReactionQueue,
  getPendingReaction,
  resetReactionQueue,
  subscribeReactionQueue,
  type ReactionQueueEvent,
} from '../reactions/queue';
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

function setup(initial: PostComment, emailConfirmed?: boolean) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  client.setQueryData<CursorPage<PostComment>>(
    queryKeys.comments('post-3', 'recent'),
    { items: [initial], nextCursor: null },
  );
  if (emailConfirmed !== undefined) {
    client.setQueryData(queryKeys.currentUser, {
      publicId: 'user-1',
      username: 'joao',
      fullName: 'João',
      email: 'joao@example.com',
      emailConfirmed,
    } as User);
  }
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

  it('sem e-mail confirmado, reagir ao comentário avisa e não mexe no cache (#1068)', () => {
    const mine = comment({ reactionCount: 1, myReaction: null });
    const events: ReactionQueueEvent[] = [];
    subscribeReactionQueue((event) => events.push(event));
    const { result, cached } = setup(mine, false);

    act(() => {
      result.current.toggleReaction(mine, '❤️');
    });

    expect(events.map((event) => event.type)).toContain('email-not-confirmed');
    expect(
      getPendingReaction({ kind: 'COMMENT', id: mine.publicId }),
    ).toBeUndefined();
    expect(cached()?.myReaction).toBeNull();
    expect(cached()?.reactionCount).toBe(1);
  });

  it('remover sendo o único do tipo esvazia o resumo', async () => {
    const mine = comment({
      reactionCount: 1,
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
      replyTo: { username: 'joao' },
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
    // #926: replyTo só com o username do autor respondido.
    expect(thread?.items[0].replyTo).toEqual({
      username: 'joao',
    });
  });

  it('responder a uma resposta entra como irmã no mesmo fio', async () => {
    const first = reply({});
    const second = reply({
      publicId: 'comment-12',
      parentPublicId: 'comment-11',
      content: '@bia outra resposta',
      replyTo: { username: 'bia' },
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
      replyTo: { username: 'joao' },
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

describe('useComments apagar comentário (#1011)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    resetReactionQueue();
  });

  const root = (partial: Partial<PostComment>) =>
    comment({ publicId: 'comment-10', ...partial });
  const reply = (partial: Partial<PostComment>) =>
    comment({
      publicId: 'comment-11',
      parentPublicId: 'comment-10',
      depth: 1,
      content: 'resposta viva',
      replyTo: { username: 'joao' },
      author: {
        publicId: 'user-2',
        username: 'bia',
        fullName: 'Bia',
        email: '',
      },
      ...partial,
    });

  it('apagar raiz com respostas vivas vira placeholder e mantém o fio', async () => {
    const reacted = root({
      replyCount: 1,
      reactionCount: 3,
      myReaction: '❤️',
      reactionSummary: [{ emoji: '❤️', count: 3 }],
    });
    vi.mocked(deleteComment).mockResolvedValue(undefined);
    vi.mocked(getReplies).mockResolvedValue({
      items: [reacted, reply({})],
      nextCursor: null,
    });
    const { result, data } = setupPage([reacted]);
    await act(async () => {
      await result.current.loadReplies.mutateAsync(reacted);
    });

    await act(async () => {
      await result.current.remove.mutateAsync('comment-10');
    });

    // A raiz continua na lista, como placeholder na forma do
    // payload da API (#634): sem autor/conteúdo/imagem/edição e
    // com as reações zeradas.
    expect(data()?.items).toHaveLength(1);
    const placeholder = data()?.items[0];
    expect(placeholder?.deleted).toBe(true);
    expect(placeholder?.author).toBeNull();
    expect(placeholder?.content).toBeNull();
    expect(placeholder?.imageUrl).toBeNull();
    expect(placeholder?.editedAt).toBeNull();
    expect(placeholder?.reactionCount).toBe(0);
    expect(placeholder?.myReaction).toBeNull();
    expect(placeholder?.reactionSummary).toEqual([]);
    expect(placeholder?.replyCount).toBe(1);
    // E o fio segue carregado e acessível sob o placeholder.
    expect(
      data()?.threads?.['comment-10']?.items.map((item) => item.publicId),
    ).toEqual(['comment-11']);
  });

  it('apagar raiz com replyCount sem o fio carregado mantém o placeholder com o contador', async () => {
    vi.mocked(deleteComment).mockResolvedValue(undefined);
    const { result, data } = setupPage([root({ replyCount: 2 })]);

    await act(async () => {
      await result.current.remove.mutateAsync('comment-10');
    });

    expect(data()?.items).toHaveLength(1);
    expect(data()?.items[0].deleted).toBe(true);
    expect(data()?.items[0].replyCount).toBe(2);
    expect(data()?.threads?.['comment-10']).toBeUndefined();
  });

  it('apagar raiz sem respostas vivas some da lista', async () => {
    vi.mocked(deleteComment).mockResolvedValue(undefined);
    const { result, data } = setupPage([root({ replyCount: 0 })]);

    await act(async () => {
      await result.current.remove.mutateAsync('comment-10');
    });

    expect(data()?.items).toHaveLength(0);
  });

  it('apagar comentário invalida o feed e o detalhe do post', async () => {
    vi.mocked(deleteComment).mockResolvedValue(undefined);
    const { result, client } = setupPage([root({ replyCount: 0 })]);
    client.setQueryData(queryKeys.post('post-3'), { publicId: 'post-3' });
    client.setQueryData(['feed', ''], { pages: [] });

    await act(async () => {
      await result.current.remove.mutateAsync('comment-10');
    });

    // A prévia e o contador do post moram nessas queries: é a
    // invalidação que tira o comentário apagado delas (#1011).
    expect(client.getQueryState(queryKeys.post('post-3'))?.isInvalidated).toBe(
      true,
    );
    expect(client.getQueryState(['feed', ''])?.isInvalidated).toBe(true);
  });
});

describe('useComments apagar não expõe o autor removido nas respostas (#1018)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    resetReactionQueue();
  });

  const bia = {
    publicId: 'user-2',
    username: 'bia',
    fullName: 'Bia',
    email: '',
  };
  const carol = {
    publicId: 'user-3',
    username: 'carol',
    fullName: 'Carol',
    email: '',
  };
  const root = (partial: Partial<PostComment>) =>
    comment({ publicId: 'comment-10', replyCount: 3, ...partial });
  const replyToRoot = (partial: Partial<PostComment>) =>
    comment({
      publicId: 'comment-11',
      parentPublicId: 'comment-10',
      depth: 1,
      content: '@joao resposta da bia',
      replyTo: { username: 'joao' },
      author: bia,
      ...partial,
    });
  const mentionOnlyReply = (partial: Partial<PostComment>) =>
    comment({
      publicId: 'comment-13',
      parentPublicId: 'comment-10',
      depth: 1,
      content: '@joao',
      replyTo: { username: 'joao' },
      author: carol,
      ...partial,
    });
  const replyToReply = (partial: Partial<PostComment>) =>
    comment({
      publicId: 'comment-12',
      parentPublicId: 'comment-11',
      depth: 1,
      content: '@bia resposta da carol',
      replyTo: { username: 'bia' },
      author: carol,
      ...partial,
    });

  it('apagar a raiz tira o replyTo e o prefixo de menção das respostas carregadas', async () => {
    vi.mocked(deleteComment).mockResolvedValue(undefined);
    const rootComment = root({});
    vi.mocked(getReplies).mockResolvedValue({
      items: [
        rootComment,
        replyToRoot({}),
        mentionOnlyReply({}),
        replyToReply({}),
      ],
      nextCursor: null,
    });
    const { result, data } = setupPage([rootComment]);
    await act(async () => {
      await result.current.loadReplies.mutateAsync(rootComment);
    });

    await act(async () => {
      await result.current.remove.mutateAsync('comment-10');
    });

    expect(data()?.items[0].deleted).toBe(true);
    const thread = data()?.threads?.['comment-10'];
    // A forma que a API devolve para resposta a removido (#634):
    // sem replyTo e sem o prefixo de menção no conteúdo exibido.
    const detached = thread?.items.find(
      (item) => item.publicId === 'comment-11',
    );
    expect(detached?.replyTo).toBeNull();
    expect(detached?.content).toBe('resposta da bia');
    // Conteúdo que era só a menção vira vazio, como na API.
    const mentionOnly = thread?.items.find(
      (item) => item.publicId === 'comment-13',
    );
    expect(mentionOnly?.replyTo).toBeNull();
    expect(mentionOnly?.content).toBe('');
    // Quem respondia a outro comentário (não ao removido) não muda.
    const untouched = thread?.items.find(
      (item) => item.publicId === 'comment-12',
    );
    expect(untouched?.replyTo).toEqual({ username: 'bia' });
    expect(untouched?.content).toBe('@bia resposta da carol');
    // Nenhum item carregado segue nomeando o autor removido.
    const loaded = [
      ...(data()?.items ?? []),
      ...Object.values(data()?.threads ?? {}).flatMap((t) => t.items),
    ];
    expect(loaded.every((item) => item.replyTo?.username !== 'joao')).toBe(
      true,
    );
    expect(
      loaded.every((item) => !(item.content ?? '').includes('@joao')),
    ).toBe(true);
  });

  it('apagar uma resposta tira o replyTo e o prefixo de quem respondia a ela', async () => {
    vi.mocked(deleteComment).mockResolvedValue(undefined);
    const rootComment = root({ replyCount: 2 });
    vi.mocked(getReplies).mockResolvedValue({
      items: [
        rootComment,
        replyToRoot({
          reactionCount: 2,
          myReaction: '❤️',
          reactionSummary: [{ emoji: '❤️', count: 2 }],
        }),
        replyToReply({}),
      ],
      nextCursor: null,
    });
    const { result, data } = setupPage([rootComment]);
    await act(async () => {
      await result.current.loadReplies.mutateAsync(rootComment);
    });

    await act(async () => {
      await result.current.remove.mutateAsync('comment-11');
    });

    const thread = data()?.threads?.['comment-10'];
    // A resposta apagada tem filha viva carregada: a API a mantém
    // como lápide no fio (#803, filhas diretas por parent_id) e o
    // espelho local faz o mesmo (#1028) — placeholder na forma do
    // payload (#634), ancorando a filha desanexada.
    expect(thread?.items.map((item) => item.publicId)).toEqual([
      'comment-11',
      'comment-12',
    ]);
    const placeholder = thread?.items[0];
    expect(placeholder?.deleted).toBe(true);
    expect(placeholder?.author).toBeNull();
    expect(placeholder?.content).toBeNull();
    expect(placeholder?.imageUrl).toBeNull();
    expect(placeholder?.editedAt).toBeNull();
    expect(placeholder?.reactionCount).toBe(0);
    expect(placeholder?.myReaction).toBeNull();
    expect(placeholder?.reactionSummary).toEqual([]);
    expect(placeholder?.replyTo).toBeNull();
    expect(placeholder?.replyCount).toBe(1);
    const detached = thread?.items[1];
    expect(detached?.replyTo).toBeNull();
    expect(detached?.content).toBe('resposta da carol');
    expect(data()?.items[0].replyCount).toBe(1);
  });
});
