import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AuthState } from '../../../auth/store';
import { renderWithProviders, seedAuth } from '../../../../test/render';
import { ToastProvider } from '../../../../shared/ui/toast';
import { followUser, unfollowUser } from '../../api/follow';
import { useFollowUiStore } from '../../store';
import { FollowButton } from '.';

vi.mock('../../api/follow', () => ({
  followUser: vi.fn(),
  unfollowUser: vi.fn(),
  getFollowList: vi.fn(),
}));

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
      <ToastProvider>
        <FollowButton
          username="joao"
          displayName="João"
          followedByMe={followedByMe}
        />
      </ToastProvider>
    </>,
    '/feed',
  );
}

describe('FollowButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useFollowUiStore.setState({ overrides: {} });
  });

  it('segue de forma otimista e reconcilia com a API', async () => {
    vi.mocked(followUser).mockResolvedValue({
      username: 'joao',
      followedByMe: true,
      followerCount: 3,
    });
    renderButton();

    const button = screen.getByRole('button', { name: 'Seguir João' });
    await userEvent.click(button);

    expect(followUser).toHaveBeenCalledWith('joao');
    expect(
      await screen.findByRole('button', { name: 'Deixar de seguir João' }),
    ).toHaveTextContent('Seguindo');
  });

  it('deixa de seguir e volta para Seguir', async () => {
    vi.mocked(unfollowUser).mockResolvedValue({
      username: 'joao',
      followedByMe: false,
      followerCount: 2,
    });
    renderButton(true);

    await userEvent.click(
      screen.getByRole('button', { name: 'Deixar de seguir João' }),
    );

    expect(unfollowUser).toHaveBeenCalledWith('joao');
    expect(
      await screen.findByRole('button', { name: 'Seguir João' }),
    ).toHaveTextContent('Seguir');
  });

  it('falha da API desfaz o estado otimista (rollback)', async () => {
    vi.mocked(followUser).mockRejectedValue(new Error('rede'));
    renderButton();

    await userEvent.click(screen.getByRole('button', { name: 'Seguir João' }));

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Seguir João' }),
      ).toBeInTheDocument(),
    );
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
        <ToastProvider>
          <FollowButton username="maria" displayName="Maria" />
        </ToastProvider>
      </>,
      '/maria',
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
