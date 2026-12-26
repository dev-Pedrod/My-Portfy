import { AxiosError } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '../../../shared/api/client';
import {
  clearFollowQueue,
  discardPendingFollowByUsername,
  flushFollowQueue,
  getPendingFollow,
  initFollowQueue,
  overlayFollow,
  resetFollowQueue,
  setDesiredFollow,
  subscribeFollowQueue,
  type FollowQueueEvent,
} from './queue';

vi.mock('../../../shared/api/client', () => ({
  api: { post: vi.fn() },
}));

const QUEUE_KEY = 'myportfy:follow-queue:v1';
const post = vi.mocked(api.post);
const USER_1 = 'user-1';
const USER_2 = 'user-2';

function appliedResult(
  userId: string,
  overrides: Record<string, unknown> = {},
) {
  return {
    data: {
      results: [
        {
          userId,
          status: 'APPLIED',
          code: null,
          following: true,
          followerCount: 4,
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

describe('follow queue (#792)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    resetFollowQueue();
    post.mockReset();
    post.mockResolvedValue({ data: { results: [] } } as never);
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: true });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('colapsa gestos na mesma pessoa em um item só', () => {
    setDesiredFollow(USER_1, 'ana', true, false);
    setDesiredFollow(USER_1, 'ana', true, false);
    expect(getPendingFollow(USER_1)?.desired).toBe(true);
    expect(getPendingFollow(USER_1)?.base).toBe(false);
    expect(storedItems()).toHaveLength(1);
  });

  it('seguir e desseguir de volta à base remove o item — zero tráfego', async () => {
    setDesiredFollow(USER_1, 'ana', true, false);
    setDesiredFollow(USER_1, 'ana', false, false);
    expect(getPendingFollow(USER_1)).toBeUndefined();
    await flushFollowQueue();
    expect(post).not.toHaveBeenCalled();
  });

  it('mantém a base original em gestos seguidos', () => {
    setDesiredFollow(USER_1, 'ana', false, true);
    setDesiredFollow(USER_1, 'ana', true, true);
    setDesiredFollow(USER_1, 'ana', false, true);
    expect(getPendingFollow(USER_1)?.base).toBe(true);
    expect(getPendingFollow(USER_1)?.desired).toBe(false);
  });

  it('persiste e recarrega a fila no próximo acesso (overlay)', async () => {
    setDesiredFollow(USER_1, 'ana', true, false);
    vi.resetModules();
    const fresh = await import('./queue');
    fresh.initFollowQueue();
    const pendingItem = fresh.getPendingFollow(USER_1);
    expect(pendingItem?.desired).toBe(true);
    const display = fresh.overlayFollow(
      { following: false, followerCount: 3 },
      pendingItem,
    );
    expect(display.following).toBe(true);
    expect(display.followerCount).toBe(4);
  });

  it('descarta item persistido com mais de 24h', async () => {
    const dayAgo = Date.now() - 25 * 60 * 60 * 1_000;
    localStorage.setItem(
      QUEUE_KEY,
      JSON.stringify([
        {
          userId: USER_1,
          username: 'ana',
          desired: true,
          base: false,
          at: dayAgo,
        },
      ]),
    );
    vi.resetModules();
    const fresh = await import('./queue');
    fresh.initFollowQueue();
    expect(fresh.getPendingFollow(USER_1)).toBeUndefined();
  });

  it('respeita o teto de 200 alvos na persistência', () => {
    for (let i = 0; i < 205; i += 1) {
      setDesiredFollow(`u-${i}`, `user${i}`, true, false);
    }
    expect(storedItems()).toHaveLength(200);
  });

  it('envia ao completar o lote de 20 itens', async () => {
    post.mockResolvedValue(appliedResult('u-0'));
    for (let i = 0; i < 20; i += 1) {
      setDesiredFollow(`u-${i}`, `user${i}`, true, false);
    }
    await drainMicrotasks();
    expect(post).toHaveBeenCalledTimes(1);
    const body = post.mock.calls[0][1] as { items: unknown[] };
    expect(body.items).toHaveLength(20);
  });

  it('envia por tempo (10s) sem lote completo', async () => {
    setDesiredFollow(USER_1, 'ana', true, false);
    expect(post).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(post).toHaveBeenCalledTimes(1);
    expect(String(post.mock.calls[0][0])).toContain('/users/follows/batch');
    const body = post.mock.calls[0][1] as {
      items: Array<Record<string, unknown>>;
    };
    expect(body.items[0]).toMatchObject({ userId: USER_1, following: true });
  });

  it('envia quando a aba esconde e quando a rede volta', async () => {
    initFollowQueue();
    setDesiredFollow(USER_1, 'ana', true, false);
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
    setDesiredFollow(USER_2, 'bia', true, false);
    window.dispatchEvent(new Event('online'));
    await drainMicrotasks();
    expect(post.mock.calls.length).toBeGreaterThan(before);
  });

  it('pagehide usa keepalive e mantém o item na fila', () => {
    initFollowQueue();
    setDesiredFollow(USER_1, 'ana', true, false);
    window.dispatchEvent(new Event('pagehide'));
    const calls = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls;
    // Módulos frescos de outros testes também ouvem pagehide: o que
    // importa é o keepalive desta fila sair para o lote.
    const batchCalls = calls.filter(([url]) =>
      String(url).includes('/users/follows/batch'),
    );
    expect(batchCalls.length).toBeGreaterThanOrEqual(1);
    expect((batchCalls[0][1] as { keepalive?: boolean }).keepalive).toBe(true);
    // Sem reconciliação: o item continua pendente para confirmar no
    // próximo acesso.
    expect(getPendingFollow(USER_1)).toBeDefined();
  });

  it('APPLIED adota o resumo do servidor e limpa o item', async () => {
    const events: FollowQueueEvent[] = [];
    subscribeFollowQueue((event) => events.push(event));
    post.mockResolvedValue(appliedResult(USER_1));
    setDesiredFollow(USER_1, 'ana', true, false);
    await flushFollowQueue();
    expect(getPendingFollow(USER_1)).toBeUndefined();
    const applied = events.find((event) => event.type === 'applied');
    expect(applied).toMatchObject({
      type: 'applied',
      username: 'ana',
      summary: { following: true, followerCount: 4 },
      superseded: false,
    });
  });

  it('clique durante o voo de volta à base colapsa o item; a resposta do voo vira o estado', async () => {
    // Numa fila booleana, o gesto durante o voo que não colapsa
    // não existe: desseguir com base=false É a base — o item some
    // e a resposta do voo em andamento é o estado que fica (o
    // mesmo compromisso da fila de reações no gesto de volta à
    // base durante o voo).
    let resolvePost: (value: never) => void = () => undefined;
    post.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvePost = resolve as (value: never) => void;
        }),
    );
    const events: FollowQueueEvent[] = [];
    subscribeFollowQueue((event) => events.push(event));
    setDesiredFollow(USER_1, 'ana', true, false);
    const flight = flushFollowQueue();
    setDesiredFollow(USER_1, 'ana', false, false);
    expect(getPendingFollow(USER_1)).toBeUndefined();
    resolvePost(appliedResult(USER_1));
    await flight;
    expect(getPendingFollow(USER_1)).toBeUndefined();
    expect(events).toContainEqual(
      expect.objectContaining({
        type: 'applied',
        summary: { following: true, followerCount: 4 },
        superseded: false,
      }),
    );
  });

  it('DISCARDED reverte só aquele alvo, em silêncio', async () => {
    const events: FollowQueueEvent[] = [];
    subscribeFollowQueue((event) => events.push(event));
    post.mockResolvedValue({
      data: {
        results: [
          {
            userId: USER_1,
            status: 'DISCARDED',
            code: 'INTERACTION_NOT_ALLOWED',
            following: null,
            followerCount: null,
          },
          {
            userId: USER_2,
            status: 'APPLIED',
            code: null,
            following: true,
            followerCount: 7,
          },
        ],
      },
    } as never);
    setDesiredFollow(USER_1, 'ana', true, false);
    setDesiredFollow(USER_2, 'bia', true, false);
    await flushFollowQueue();
    expect(getPendingFollow(USER_1)).toBeUndefined();
    expect(getPendingFollow(USER_2)).toBeUndefined();
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'reverted', userId: USER_1 }),
    );
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'applied', userId: USER_2 }),
    );
  });

  it('falha transitória (5xx) mantém item e tela', async () => {
    const events: FollowQueueEvent[] = [];
    subscribeFollowQueue((event) => events.push(event));
    post.mockRejectedValue(axiosError(503));
    setDesiredFollow(USER_1, 'ana', true, false);
    await flushFollowQueue();
    expect(getPendingFollow(USER_1)?.desired).toBe(true);
    expect(events.some((event) => event.type === 'reverted')).toBe(false);
  });

  it('403 de e-mail não confirmado reverte o lote e dispara o aviso', async () => {
    const events: FollowQueueEvent[] = [];
    subscribeFollowQueue((event) => events.push(event));
    post.mockRejectedValue(axiosError(403, 'EMAIL_NOT_CONFIRMED'));
    setDesiredFollow(USER_1, 'ana', true, false);
    setDesiredFollow(USER_2, 'bia', true, false);
    await flushFollowQueue();
    expect(getPendingFollow(USER_1)).toBeUndefined();
    expect(getPendingFollow(USER_2)).toBeUndefined();
    expect(events).toContainEqual({ type: 'email-not-confirmed' });
    expect(events.filter((event) => event.type === 'reverted')).toHaveLength(2);
  });

  it('401 limpa a fila junto com a sessão', async () => {
    post.mockRejectedValue(axiosError(401));
    setDesiredFollow(USER_1, 'ana', true, false);
    await flushFollowQueue();
    expect(getPendingFollow(USER_1)).toBeUndefined();
    expect(localStorage.getItem(QUEUE_KEY)).toBeNull();
  });

  it('logout limpa a fila (clearFollowQueue)', () => {
    setDesiredFollow(USER_1, 'ana', true, false);
    setDesiredFollow(USER_2, 'bia', true, false);
    clearFollowQueue();
    expect(getPendingFollow(USER_1)).toBeUndefined();
    expect(getPendingFollow(USER_2)).toBeUndefined();
    expect(localStorage.getItem(QUEUE_KEY)).toBeNull();
  });

  it('bloquear descarta o gesto pendente daquela pessoa', async () => {
    setDesiredFollow(USER_1, 'ana', true, false);
    setDesiredFollow(USER_2, 'bia', true, false);
    discardPendingFollowByUsername('ANA');
    expect(getPendingFollow(USER_1)).toBeUndefined();
    expect(getPendingFollow(USER_2)).toBeDefined();
    await flushFollowQueue();
    const body = post.mock.calls[0]?.[1] as {
      items: Array<Record<string, unknown>>;
    };
    expect(body.items).toHaveLength(1);
    expect(body.items[0]).toMatchObject({ userId: USER_2 });
  });

  it('overlay sem pendência devolve o estado do servidor', () => {
    const server = { following: true, followerCount: 2 };
    expect(overlayFollow(server, undefined)).toEqual(server);
  });

  it('overlay ajusta o contador pelo delta nos dois sentidos', () => {
    expect(
      overlayFollow(
        { following: false, followerCount: 3 },
        {
          userId: USER_1,
          username: 'ana',
          desired: true,
          base: false,
          at: 1,
        },
      ),
    ).toEqual({ following: true, followerCount: 4 });
    expect(
      overlayFollow(
        { following: true, followerCount: 3 },
        {
          userId: USER_1,
          username: 'ana',
          desired: false,
          base: true,
          at: 1,
        },
      ),
    ).toEqual({ following: false, followerCount: 2 });
    // Sem contador na superfície, ele continua ausente.
    expect(
      overlayFollow(
        { following: false, followerCount: null },
        {
          userId: USER_1,
          username: 'ana',
          desired: true,
          base: false,
          at: 1,
        },
      ).followerCount,
    ).toBeNull();
  });
});
