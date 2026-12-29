import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '../../../shared/api/client';
import { queryKeys } from '../../../shared/api/query-keys';
import type { User } from '../../../shared/types/user';
import {
  flushFollowQueue,
  getPendingFollow,
  resetFollowQueue,
  subscribeFollowQueue,
  type FollowQueueEvent,
} from './queue';
import { useQueuedFollow } from './useQueuedFollow';

vi.mock('../../../shared/api/client', () => ({
  api: {
    post: vi.fn(),
    get: vi.fn().mockRejectedValue(new Error('sem rede no teste')),
  },
}));

const post = vi.mocked(api.post);

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const SERVER = { following: false, followerCount: 3 };

describe('useQueuedFollow (#792)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    resetFollowQueue();
    post.mockResolvedValue({
      data: {
        results: [
          {
            userId: 'user-1',
            status: 'APPLIED',
            code: null,
            following: true,
            followerCount: 4,
          },
        ],
      },
    } as never);
  });

  it('clique é síncrono: pinta e ajusta o contador sem rede', () => {
    const { result } = renderHook(
      () => useQueuedFollow('user-1', 'ana', SERVER),
      { wrapper },
    );
    act(() => {
      result.current.toggle();
    });
    expect(result.current.followed).toBe(true);
    expect(result.current.followerCount).toBe(4);
    expect(result.current.hasPending).toBe(true);
    expect(post).not.toHaveBeenCalled();
  });

  it('rajada no mesmo tick colapsa: dois cliques voltam à base', () => {
    const { result } = renderHook(
      () => useQueuedFollow('user-1', 'ana', SERVER),
      { wrapper },
    );
    act(() => {
      result.current.toggle();
      result.current.toggle();
    });
    expect(result.current.followed).toBe(false);
    expect(result.current.followerCount).toBe(3);
    expect(result.current.hasPending).toBe(false);
  });

  it('flush aplicado adota o resumo autoritativo do servidor', async () => {
    const { result } = renderHook(
      () => useQueuedFollow('user-1', 'ana', SERVER),
      { wrapper },
    );
    act(() => {
      result.current.toggle();
    });
    await act(async () => {
      await flushFollowQueue();
    });
    expect(result.current.followed).toBe(true);
    expect(result.current.followerCount).toBe(4);
    expect(result.current.hasPending).toBe(false);
  });

  it('descarte definitivo reverte em silêncio para o estado do servidor', async () => {
    post.mockResolvedValue({
      data: {
        results: [
          {
            userId: 'user-1',
            status: 'DISCARDED',
            code: 'USER_INACTIVE',
            following: null,
            followerCount: null,
          },
        ],
      },
    } as never);
    const { result } = renderHook(
      () => useQueuedFollow('user-1', 'ana', SERVER),
      { wrapper },
    );
    act(() => {
      result.current.toggle();
    });
    expect(result.current.followed).toBe(true);
    await act(async () => {
      await flushFollowQueue();
    });
    expect(result.current.followed).toBe(false);
    expect(result.current.followerCount).toBe(3);
    expect(result.current.hasPending).toBe(false);
  });

  it('sem e-mail confirmado, o clique avisa na hora e não enfileira (#1068)', () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    client.setQueryData(queryKeys.currentUser, {
      publicId: 'user-0',
      username: 'eu',
      fullName: 'Eu Mesmo',
      email: 'eu@example.com',
      emailConfirmed: false,
    } as User);
    const events: FollowQueueEvent[] = [];
    subscribeFollowQueue((event) => events.push(event));
    const seededWrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(
      () => useQueuedFollow('user-1', 'ana', SERVER),
      { wrapper: seededWrapper },
    );

    let returned: boolean | undefined;
    act(() => {
      returned = result.current.toggle();
    });

    expect(returned).toBe(false);
    expect(result.current.followed).toBe(false);
    expect(result.current.followerCount).toBe(3);
    expect(getPendingFollow('user-1')).toBeUndefined();
    expect(events.map((event) => event.type)).toContain('email-not-confirmed');
    expect(post).not.toHaveBeenCalled();
  });

  it('sem publicId do alvo, o clique não enfileira', () => {
    const { result } = renderHook(() => useQueuedFollow(null, 'ana', SERVER), {
      wrapper,
    });
    act(() => {
      result.current.toggle();
    });
    expect(result.current.followed).toBe(false);
    expect(result.current.hasPending).toBe(false);
  });
});
