import { AxiosError } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '../../../shared/api/client';
import {
  clearReactionQueue,
  flushReactionQueue,
  getPendingReaction,
  initReactionQueue,
  overlaySummary,
  resetReactionQueue,
  setDesiredReaction,
  subscribeReactionQueue,
  type ReactionQueueEvent,
} from './queue';

vi.mock('../../../shared/api/client', () => ({
  api: { post: vi.fn() },
}));

const QUEUE_KEY = 'myportfy:reaction-queue:v1';
const post = vi.mocked(api.post);
const POST_1 = { kind: 'POST' as const, id: 'post-1' };
const COMMENT_1 = { kind: 'COMMENT' as const, id: 'comment-1' };

function appliedResult(id: string, overrides: Record<string, unknown> = {}) {
  return {
    data: {
      results: [
        {
          target: 'POST',
          id,
          status: 'APPLIED',
          reactionCount: 3,
          reactedByMe: true,
          type: '❤️',
          reactionSummary: [{ emoji: '❤️', count: 3 }],
          ...overrides,
        },
      ],
    },
  } as never;
}

function axiosError(status: number, code?: string): AxiosError {
  return new AxiosError('erro', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: '',
    headers: {},
    config: { headers: {} },
    data: code ? { code } : {},
  } as never);
}

async function drainMicrotasks(): Promise<void> {
  for (let i = 0; i < 20; i += 1) await Promise.resolve();
}

function storedItems(): unknown[] {
  return JSON.parse(localStorage.getItem(QUEUE_KEY) ?? '[]') as unknown[];
}

describe('reaction queue (#788)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    resetReactionQueue();
    post.mockReset();
    post.mockResolvedValue({ data: { results: [] } } as never);
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: true });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('colapsa gestos no mesmo alvo em um item só', () => {
    setDesiredReaction(POST_1, '❤️', null);
    setDesiredReaction(POST_1, '👏', null);
    expect(getPendingReaction(POST_1)?.desired).toBe('👏');
    expect(getPendingReaction(POST_1)?.base).toBeNull();
    expect(storedItems()).toHaveLength(1);
  });

  it('desired igual à base remove o item — zero tráfego', async () => {
    setDesiredReaction(POST_1, '❤️', null);
    setDesiredReaction(POST_1, null, null);
    expect(getPendingReaction(POST_1)).toBeUndefined();
    await flushReactionQueue();
    expect(post).not.toHaveBeenCalled();
  });

  it('mantém a base original em gestos seguidos', () => {
    setDesiredReaction(POST_1, '👏', '❤️');
    setDesiredReaction(POST_1, '💡', '❤️');
    expect(getPendingReaction(POST_1)?.base).toBe('❤️');
    expect(getPendingReaction(POST_1)?.desired).toBe('💡');
  });

  it('persiste e recarrega a fila no próximo acesso (overlay)', async () => {
    setDesiredReaction(POST_1, '👏', '❤️');
    vi.resetModules();
    const fresh = await import('./queue');
    fresh.initReactionQueue();
    const pendingItem = fresh.getPendingReaction(POST_1);
    expect(pendingItem?.desired).toBe('👏');
    const display = fresh.overlaySummary(
      { mine: '❤️', count: 3, summary: [{ emoji: '❤️', count: 3 }] },
      pendingItem,
    );
    expect(display.mine).toBe('👏');
    expect(display.count).toBe(3);
    // Trocar o meu emoji move 1 do grupo antigo para o novo grupo.
    expect(display.summary).toEqual([
      { emoji: '❤️', count: 2 },
      { emoji: '👏', count: 1 },
    ]);
  });

  it('descarta item persistido com mais de 24h', async () => {
    const dayAgo = Date.now() - 25 * 60 * 60 * 1_000;
    localStorage.setItem(
      QUEUE_KEY,
      JSON.stringify([
        { target: POST_1, desired: '❤️', base: null, at: dayAgo },
      ]),
    );
    vi.resetModules();
    const fresh = await import('./queue');
    fresh.initReactionQueue();
    expect(fresh.getPendingReaction(POST_1)).toBeUndefined();
  });

  it('respeita o teto de 200 alvos na persistência', () => {
    for (let i = 0; i < 205; i += 1) {
      setDesiredReaction({ kind: 'POST', id: `p-${i}` }, '❤️', null);
    }
    expect(storedItems()).toHaveLength(200);
  });

  it('envia ao completar o lote de 20 itens', async () => {
    post.mockResolvedValue(appliedResult('p-0'));
    for (let i = 0; i < 20; i += 1) {
      setDesiredReaction({ kind: 'POST', id: `p-${i}` }, '❤️', null);
    }
    await drainMicrotasks();
    expect(post).toHaveBeenCalledTimes(1);
    const body = post.mock.calls[0][1] as { items: unknown[] };
    expect(body.items).toHaveLength(20);
  });

  it('envia por tempo (10s) sem lote completo', async () => {
    setDesiredReaction(POST_1, '❤️', null);
    expect(post).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(post).toHaveBeenCalledTimes(1);
    expect(String(post.mock.calls[0][0])).toContain('/posts/reactions/batch');
  });

  it('envia quando a aba esconde e quando a rede volta', async () => {
    initReactionQueue();
    setDesiredReaction(POST_1, '❤️', null);
    Object.defineProperty(document, 'visibilityState', {
      value: 'hidden',
      configurable: true,
    });
    document.dispatchEvent(new Event('visibilitychange'));
    await drainMicrotasks();
    // Instâncias frescas de outros testes ouvem o mesmo evento com a
    // própria fila: o que importa é o lote desta fila sair.
    expect(post.mock.calls.length).toBeGreaterThanOrEqual(1);

    const before = post.mock.calls.length;
    setDesiredReaction(COMMENT_1, '👏', null);
    window.dispatchEvent(new Event('online'));
    await drainMicrotasks();
    expect(post.mock.calls.length).toBeGreaterThan(before);
  });

  it('pagehide usa keepalive e mantém o item na fila', () => {
    initReactionQueue();
    setDesiredReaction(POST_1, '❤️', null);
    window.dispatchEvent(new Event('pagehide'));
    const calls = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls;
    // Módulos frescos de outros testes também ouvem pagehide: o que
    // importa é o keepalive desta fila sair para o lote.
    const batchCalls = calls.filter(([url]) =>
      String(url).includes('/posts/reactions/batch'),
    );
    expect(batchCalls.length).toBeGreaterThanOrEqual(1);
    expect((batchCalls[0][1] as { keepalive?: boolean }).keepalive).toBe(true);
    // Sem reconciliação: o item continua pendente para confirmar no
    // próximo acesso.
    expect(getPendingReaction(POST_1)).toBeDefined();
  });

  it('APPLIED adota o resumo do servidor e limpa o item', async () => {
    const events: ReactionQueueEvent[] = [];
    subscribeReactionQueue((event) => events.push(event));
    post.mockResolvedValue(appliedResult('post-1'));
    setDesiredReaction(POST_1, '❤️', null);
    await flushReactionQueue();
    expect(getPendingReaction(POST_1)).toBeUndefined();
    const applied = events.find((event) => event.type === 'applied');
    expect(applied).toMatchObject({
      type: 'applied',
      summary: { mine: '❤️', count: 3, summary: [{ emoji: '❤️', count: 3 }] },
      superseded: false,
    });
  });

  it('clique durante o voo não é sobrescrito pela resposta', async () => {
    let resolvePost: (value: never) => void = () => undefined;
    post.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvePost = resolve as (value: never) => void;
        }),
    );
    const events: ReactionQueueEvent[] = [];
    subscribeReactionQueue((event) => events.push(event));
    setDesiredReaction(POST_1, '❤️', null);
    const flight = flushReactionQueue();
    setDesiredReaction(POST_1, '👏', null);
    resolvePost(appliedResult('post-1'));
    await flight;
    const pendingItem = getPendingReaction(POST_1);
    expect(pendingItem?.desired).toBe('👏');
    // A resposta do voo antigo vira a nova base.
    expect(pendingItem?.base).toBe('❤️');
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'applied', superseded: true }),
    );
  });

  it('DISCARDED reverte só aquele alvo, em silêncio', async () => {
    const events: ReactionQueueEvent[] = [];
    subscribeReactionQueue((event) => events.push(event));
    post.mockResolvedValue({
      data: {
        results: [
          { target: 'POST', id: 'post-1', status: 'DISCARDED', code: 'STALE' },
          {
            target: 'COMMENT',
            id: 'comment-1',
            status: 'APPLIED',
            reactionCount: 1,
            reactedByMe: true,
            type: '👏',
            reactionSummary: [{ emoji: '👏', count: 1 }],
          },
        ],
      },
    } as never);
    setDesiredReaction(POST_1, '❤️', null);
    setDesiredReaction(COMMENT_1, '👏', null);
    await flushReactionQueue();
    expect(getPendingReaction(POST_1)).toBeUndefined();
    expect(getPendingReaction(COMMENT_1)).toBeUndefined();
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'reverted', target: POST_1 }),
    );
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'applied', target: COMMENT_1 }),
    );
  });

  it('falha transitória (5xx) mantém item e tela', async () => {
    const events: ReactionQueueEvent[] = [];
    subscribeReactionQueue((event) => events.push(event));
    post.mockRejectedValue(axiosError(503));
    setDesiredReaction(POST_1, '❤️', null);
    await flushReactionQueue();
    expect(getPendingReaction(POST_1)?.desired).toBe('❤️');
    expect(events.some((event) => event.type === 'reverted')).toBe(false);
  });

  it('403 de e-mail não confirmado reverte o lote e dispara o aviso', async () => {
    const events: ReactionQueueEvent[] = [];
    subscribeReactionQueue((event) => events.push(event));
    post.mockRejectedValue(axiosError(403, 'EMAIL_NOT_CONFIRMED'));
    setDesiredReaction(POST_1, '❤️', null);
    setDesiredReaction(COMMENT_1, '👏', null);
    await flushReactionQueue();
    expect(getPendingReaction(POST_1)).toBeUndefined();
    expect(getPendingReaction(COMMENT_1)).toBeUndefined();
    expect(events).toContainEqual({ type: 'email-not-confirmed' });
    expect(events.filter((event) => event.type === 'reverted')).toHaveLength(2);
  });

  it('401 limpa a fila junto com a sessão', async () => {
    post.mockRejectedValue(axiosError(401));
    setDesiredReaction(POST_1, '❤️', null);
    await flushReactionQueue();
    expect(getPendingReaction(POST_1)).toBeUndefined();
    expect(localStorage.getItem(QUEUE_KEY)).toBeNull();
  });

  it('logout limpa a fila (clearReactionQueue)', () => {
    setDesiredReaction(POST_1, '❤️', null);
    setDesiredReaction(COMMENT_1, '👏', null);
    clearReactionQueue();
    expect(getPendingReaction(POST_1)).toBeUndefined();
    expect(getPendingReaction(COMMENT_1)).toBeUndefined();
    expect(localStorage.getItem(QUEUE_KEY)).toBeNull();
  });

  it('emoji inválido nem entra na fila (#854)', () => {
    setDesiredReaction(POST_1, 'não é emoji', null);
    setDesiredReaction(POST_1, '❤️❤️', null);
    setDesiredReaction(POST_1, 'a', null);
    expect(getPendingReaction(POST_1)).toBeUndefined();
    expect(storedItems()).toHaveLength(0);
  });

  it('item persistido com o nome do tipo antigo é descartado na leitura (#854)', async () => {
    localStorage.setItem(
      QUEUE_KEY,
      JSON.stringify([
        { target: POST_1, desired: 'LIKE', base: null, at: Date.now() },
      ]),
    );
    vi.resetModules();
    const fresh = await import('./queue');
    fresh.initReactionQueue();
    expect(fresh.getPendingReaction(POST_1)).toBeUndefined();
  });

  it('overlay sem pendência devolve o estado do servidor', () => {
    const server = {
      mine: '❤️',
      count: 2,
      summary: [{ emoji: '❤️', count: 2 }],
    };
    expect(overlaySummary(server, undefined)).toEqual(server);
  });
});
