import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders, seedAuth } from '../../../../test/render';
import type { AuthState } from '../../../auth/store';
import { searchAll } from '../../api/search';
import { SearchPage } from '.';

vi.mock('../../api/search', () => ({ searchAll: vi.fn() }));
vi.mock('../../../../routes/layout/Navbar', () => ({ Navbar: () => null }));
vi.mock('../../../../routes/layout/Sidebar', () => ({ Sidebar: () => null }));

const authValue: AuthState = {
  user: { publicId: 'user-1', username: 'maria' } as AuthState['user'],
  authenticated: true,
  loading: false,
  login: vi.fn(async () => undefined),
  logout: vi.fn(async () => undefined),
  setUser: vi.fn(),
  restore: vi.fn(),
};

const emptyPage = { content: [], page: 0, size: 10, hasNext: false };

describe('SearchPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('mostra usuários, portfólios e postagens do servidor', async () => {
    vi.mocked(searchAll).mockResolvedValue({
      query: 'react',
      users: {
        ...emptyPage,
        content: [
          {
            publicId: 'user-2',
            username: 'reactdev',
            fullName: 'React Dev',
            headline: 'Front',
          },
        ],
      },
      portfolios: {
        ...emptyPage,
        content: [
          {
            publicId: 'portfolio-3',
            username: 'maria',
            displayName: 'Maria',
            headline: 'Especialista React',
          },
        ],
      },
      posts: {
        ...emptyPage,
        content: [
          {
            publicId: 'post-4',
            title: 'Guia de React',
            authorUsername: 'maria',
            categories: ['Tecnologia'],
            reactionCount: 2,
            commentCount: 1,
          },
        ],
      },
    });
    renderWithProviders(
      <>
        {seedAuth(authValue)}
        <SearchPage />
      </>,
      '/busca?q=react',
    );
    expect(await screen.findByText('React Dev')).toBeInTheDocument();
    expect(screen.getByText('Especialista React')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Abrir publicação Guia de React' }),
    ).toHaveAttribute('href', '/post/post-4');
    expect(searchAll).toHaveBeenCalledWith('react', 'all', 0);
  });

  it('postagem sem título gera link abrindo a publicação', async () => {
    vi.mocked(searchAll).mockResolvedValue({
      query: 'carro',
      users: emptyPage,
      portfolios: emptyPage,
      posts: {
        ...emptyPage,
        content: [
          {
            publicId: 'post-7',
            title: '',
            content: 'carro',
            authorUsername: 'maria',
            authorFullName: 'Maria',
            categories: ['Geral'],
            reactionCount: 1,
            commentCount: 0,
          },
        ],
      },
    });
    renderWithProviders(
      <>
        {seedAuth(authValue)}
        <SearchPage />
      </>,
      '/busca?q=carro&type=posts',
    );
    expect(
      await screen.findByRole('link', { name: 'Abrir publicação carro' }),
    ).toHaveAttribute('href', '/post/post-7');
    expect(screen.getByRole('link', { name: 'Maria' })).toHaveAttribute(
      'href',
      '/u/maria',
    );
    // Sem foto da publicação: só o avatar do autor aparece como imagem.
    expect(document.querySelectorAll('img')).toHaveLength(1);
  });

  it('estado vazio quando nada é encontrado', async () => {
    vi.mocked(searchAll).mockResolvedValue({
      query: 'xyz',
      users: emptyPage,
      posts: emptyPage,
      portfolios: emptyPage,
    });
    renderWithProviders(
      <>
        {seedAuth(authValue)}
        <SearchPage />
      </>,
      '/busca?q=xyz',
    );
    expect(await screen.findByText(/Nenhum resultado/)).toBeInTheDocument();
  });
});
