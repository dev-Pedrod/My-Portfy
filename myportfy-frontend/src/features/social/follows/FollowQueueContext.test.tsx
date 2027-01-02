import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { AxiosError } from 'axios';
import type { ReactNode } from 'react';
import { ThemeProvider } from 'styled-components';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '../../../shared/api/client';
import { theme } from '../../../shared/ui/styles/theme';
import { FollowQueueProvider, useFollowQueue } from './FollowQueueContext';
import {
  flushFollowQueue,
  notifyEmailNotConfirmed,
  resetFollowQueue,
  setDesiredFollow,
} from './queue';

vi.mock('../../../shared/api/client', () => ({
  api: { post: vi.fn() },
}));

const batchPost = vi.mocked(api.post);

function Probe() {
  const { emailConfirmationNotice, dismissEmailConfirmationNotice } =
    useFollowQueue();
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
      <ThemeProvider theme={theme}>
        <FollowQueueProvider>{children}</FollowQueueProvider>
      </ThemeProvider>
    </QueryClientProvider>,
  );
}

describe('FollowQueueProvider (#792)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    resetFollowQueue();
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
      setDesiredFollow('user-1', 'ana', true, false);
    });
    await act(async () => {
      await flushFollowQueue();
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
