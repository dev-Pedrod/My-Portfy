import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { AxiosError } from 'axios';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '../../../shared/api/client';
import {
  ReactionQueueProvider,
  useReactionQueue,
} from './ReactionQueueContext';
import {
  flushReactionQueue,
  notifyEmailNotConfirmed,
  resetReactionQueue,
  setDesiredReaction,
} from './queue';

vi.mock('../../../shared/api/client', () => ({
  api: { post: vi.fn() },
}));

const batchPost = vi.mocked(api.post);

function Probe() {
  const { emailConfirmationNotice, dismissEmailConfirmationNotice } =
    useReactionQueue();
  return (
    <div>
      <span>{emailConfirmationNotice ? 'aviso' : 'sem-aviso'}</span>
      <button type="button" onClick={dismissEmailConfirmationNotice}>
        fechar
      </button>
    </div>
  );
}

function renderProvider(children: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ReactionQueueProvider>{children}</ReactionQueueProvider>
    </QueryClientProvider>,
  );
}

describe('ReactionQueueProvider (#788)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    resetReactionQueue();
  });

  it('403 EMAIL_NOT_CONFIRMED do lote liga o aviso inline', async () => {
    batchPost.mockRejectedValue(
      new AxiosError('erro', 'ERR', undefined, undefined, {
        status: 403,
        statusText: '',
        headers: {},
        config: { headers: {} },
        data: { code: 'EMAIL_NOT_CONFIRMED' },
      } as never),
    );
    renderProvider(<Probe />);
    expect(screen.getByText('sem-aviso')).toBeInTheDocument();

    act(() => {
      setDesiredReaction({ kind: 'POST', id: 'post-1' }, '❤️', null);
    });
    await act(async () => {
      await flushReactionQueue();
    });

    expect(screen.getByText('aviso')).toBeInTheDocument();
    act(() => {
      screen.getByRole('button', { name: 'fechar' }).click();
    });
    expect(screen.getByText('sem-aviso')).toBeInTheDocument();
  });

  it('clique barrado (#1068) liga o aviso na hora, sem enviar lote', () => {
    renderProvider(<Probe />);
    expect(screen.getByText('sem-aviso')).toBeInTheDocument();

    act(() => {
      notifyEmailNotConfirmed();
    });

    expect(screen.getByText('aviso')).toBeInTheDocument();
    expect(batchPost).not.toHaveBeenCalled();
  });
});
