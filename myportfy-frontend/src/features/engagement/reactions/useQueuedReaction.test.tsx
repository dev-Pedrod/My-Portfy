import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { queryKeys } from '../../../shared/api/query-keys';
import type { User } from '../../../shared/types/user';
import {
  getPendingReaction,
  resetReactionQueue,
  subscribeReactionQueue,
  type ReactionQueueEvent,
  type ReactionSummary,
  type ReactionTarget,
} from './queue';
import { useQueuedReaction } from './useQueuedReaction';

vi.mock('../../../shared/api/client', () => ({
  api: { post: vi.fn().mockResolvedValue({ data: { results: [] } }) },
}));

const TARGET: ReactionTarget = { kind: 'POST', id: 'post-1' };
const SERVER: ReactionSummary = { mine: null, count: 2, summary: [] };

function setup(emailConfirmed: boolean) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  client.setQueryData(queryKeys.currentUser, {
    publicId: 'user-1',
    username: 'joao',
    fullName: 'João',
    email: 'joao@example.com',
    emailConfirmed,
  } as User);
  const events: ReactionQueueEvent[] = [];
  subscribeReactionQueue((event) => events.push(event));
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const view = renderHook(() => useQueuedReaction(TARGET, SERVER), {
    wrapper,
  });
  return { ...view, events };
}

describe('useQueuedReaction (#1068)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    resetReactionQueue();
  });

  it('sem e-mail confirmado, o clique avisa na hora e não enfileira nem aplica', () => {
    const { result, events } = setup(false);

    act(() => {
      result.current.toggle('❤️');
    });

    expect(events.map((event) => event.type)).toContain('email-not-confirmed');
    expect(getPendingReaction(TARGET)).toBeUndefined();
    expect(result.current.myReaction).toBeNull();
    expect(result.current.reactionCount).toBe(2);
  });

  it('com e-mail confirmado, o clique enfileira e pinta como antes', () => {
    const { result } = setup(true);

    act(() => {
      result.current.toggle('❤️');
    });

    expect(getPendingReaction(TARGET)?.desired).toBe('❤️');
    expect(result.current.myReaction).toBe('❤️');
    expect(result.current.reactionCount).toBe(3);
  });
});
