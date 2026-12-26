import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AuthState } from '../../../auth/store';
import { renderWithProviders, seedAuth } from '../../../../test/render';
import { api } from '../../../../shared/api/client';
import {
  flushFollowQueue,
  getPendingFollow,
  resetFollowQueue,
} from '../../follows/queue';
import { FollowButton } from '.';

vi.mock('../../../../shared/api/client', () => ({
  api: { post: vi.fn() },
}));

const post = vi.mocked(api.post);

const authValue: AuthState = {
  user: { publicId: 'user-1', username: 'maria' } as AuthState['user'],
  authenticated: true,
  loading: false,
  login: vi.fn(async () => undefined),
  logout: vi.fn(async () => undefined),
  setUser: vi.fn(),
  restore: vi.fn(),
};

function renderButton(followedByMe = false) {
  return renderWithProviders(
    <>
      {seedAuth(authValue)}
      <FollowButton
        username="joao"
        userPublicId="user-9"
        displayName="João"
        followedByMe={followedByMe}
      />
    </>,
    '/feed',
  );
}

describe('FollowButton (#792)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    resetFollowQueue();
    post.mockResolvedValue({
      data: {
        results: [
          {
            userId: 'user-9',
            status: 'APPLIED',
            code: null,
            following: true,
            followerCount: 3,
          },
        ],
      },
    } as never);
  });

  afterEach(() => {
    resetFollowQueue();
  });

  it('segue na hora pelo clique, sem esperar a rede', async () => {
    renderButton();

    await userEvent.click(screen.getByRole('button', { name: 'Seguir João' }));

    expect(
      screen.getByRole('button', { name: 'Deixar de seguir João' }),
    ).toHaveTextContent('Seguindo');
    // Nada saiu ainda: o gesto está na fila, o envio é em lote.
    expect(post).not.toHaveBeenCalled();
    expect(getPendingFollow('user-9')?.desired).toBe(true);
  });

  it('o flush envia o lote com o estado desejado', async () => {
    renderButton();

    await userEvent.click(screen.getByRole('button', { name: 'Seguir João' }));
    await act(async () => {
      await flushFollowQueue();
    });

    expect(post).toHaveBeenCalledTimes(1);
    expect(String(post.mock.calls[0][0])).toContain('/users/follows/batch');
    const body = post.mock.calls[0][1] as {
      items: Array<Record<string, unknown>>;
    };
    expect(body.items[0]).toMatchObject({ userId: 'user-9', following: true });
    expect(getPendingFollow('user-9')).toBeUndefined();
    expect(
      screen.getByRole('button', { name: 'Deixar de seguir João' }),
    ).toBeInTheDocument();
  });

  it('deixar de seguir também é síncrono', async () => {
    renderButton(true);

    await userEvent.click(
      screen.getByRole('button', { name: 'Deixar de seguir João' }),
    );

    expect(
      screen.getByRole('button', { name: 'Seguir João' }),
    ).toHaveTextContent('Seguir');
    expect(getPendingFollow('user-9')?.desired).toBe(false);
  });

  it('rajada seguir → desseguir colapsa e não gera tráfego', async () => {
    renderButton();

    const button = screen.getByRole('button', { name: 'Seguir João' });
    await userEvent.click(button);
    await userEvent.click(
      screen.getByRole('button', { name: 'Deixar de seguir João' }),
    );

    expect(
      screen.getByRole('button', { name: 'Seguir João' }),
    ).toBeInTheDocument();
    expect(getPendingFollow('user-9')).toBeUndefined();
    await act(async () => {
      await flushFollowQueue();
    });
    expect(post).not.toHaveBeenCalled();
  });

  it('descarte definitivo do lote reverte o botão em silêncio', async () => {
    post.mockResolvedValue({
      data: {
        results: [
          {
            userId: 'user-9',
            status: 'DISCARDED',
            code: 'INTERACTION_NOT_ALLOWED',
            following: null,
            followerCount: null,
          },
        ],
      },
    } as never);
    renderButton();

    await userEvent.click(screen.getByRole('button', { name: 'Seguir João' }));
    expect(
      screen.getByRole('button', { name: 'Deixar de seguir João' }),
    ).toBeInTheDocument();

    await act(async () => {
      await flushFollowQueue();
    });

    expect(
      screen.getByRole('button', { name: 'Seguir João' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Seguindo')).not.toBeInTheDocument();
    // Sem toast de erro (#790): só o rollback do botão.
    expect(
      screen.queryByText(/não foi possível seguir/i),
    ).not.toBeInTheDocument();
  });

  it('não aparece para o próprio usuário', () => {
    renderWithProviders(
      <>
        {seedAuth(authValue)}
        <FollowButton
          username="maria"
          userPublicId="user-1"
          displayName="Maria"
        />
      </>,
      '/maria',
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
