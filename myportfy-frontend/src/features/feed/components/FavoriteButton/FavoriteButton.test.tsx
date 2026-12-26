import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders, seedAuth } from '../../../../test/render';
import type { AuthState } from '../../../auth/store';
import { favoritePost, unfavoritePost } from '../../api/favorites';
import { FavoriteButton } from '.';

vi.mock('../../api/favorites', () => ({
  favoritePost: vi.fn(),
  unfavoritePost: vi.fn(),
  getFavorites: vi.fn(),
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

describe('FavoriteButton', () => {
  beforeEach(() => vi.clearAllMocks());

  it('salva otimista e confirma com o servidor', async () => {
    vi.mocked(favoritePost).mockResolvedValue({
      postPublicId: 'post-7',
      favoritedByMe: true,
    });
    renderWithProviders(
      <>
        {seedAuth(authValue)}
        <FavoriteButton postId="post-7" />
      </>,
    );
    const button = screen.getByRole('button', { name: 'Salvar post' });
    await userEvent.click(button);
    expect(
      await screen.findByRole('button', { name: 'Remover dos salvos' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(favoritePost).toHaveBeenCalledWith('post-7');
    // Sem toast de sucesso (#790): o marcador preenchido é o aviso.
    expect(
      screen.queryByText('Post salvo nos seus favoritos.'),
    ).not.toBeInTheDocument();
  });

  it('falha desfaz o estado otimista', async () => {
    vi.mocked(favoritePost).mockRejectedValue(new Error('boom'));
    renderWithProviders(
      <>
        {seedAuth(authValue)}
        <FavoriteButton postId="post-7" />
      </>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Salvar post' }));
    expect(
      await screen.findByRole('button', { name: 'Salvar post' }),
    ).toHaveAttribute('aria-pressed', 'false');
    expect(unfavoritePost).not.toHaveBeenCalled();
    // Sem toast de erro (#790): só a reversão do marcador.
    expect(
      screen.queryByText(/não foi possível salvar o post/i),
    ).not.toBeInTheDocument();
  });
});
