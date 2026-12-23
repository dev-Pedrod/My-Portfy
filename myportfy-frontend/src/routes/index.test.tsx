import { configure, render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.setConfig({ testTimeout: 20000 });
configure({ asyncUtilTimeout: 10000 });
import { theme } from '../shared/ui/styles/theme';
import { getPostById } from '../features/feed/api/posts';
import { getCurrentUser } from '../features/profile/api/user';
import { MyRoutes } from '.';

vi.mock('../features/feed/api/posts', () => ({
  getAllPosts: vi.fn(async () => ({ content: [], nextCursor: null })),
  getPostById: vi.fn(),
  deletePost: vi.fn(),
  deletePostImage: vi.fn(),
  uploadPostImage: vi.fn(),
  createPost: vi.fn(),
  updatePost: vi.fn(),
}));

vi.mock('../features/profile/api/user', () => ({
  getCurrentUser: vi.fn(),
  updateCurrentUser: vi.fn(),
  changePassword: vi.fn(),
  getUserByPublicId: vi.fn(),
  createUser: vi.fn(),
  resetPassword: vi.fn(),
}));

const getCurrentUserMock = vi.mocked(getCurrentUser);

function renderAt(path: string) {
  window.history.pushState({}, '', path);
  return render(
    <ThemeProvider theme={theme}>
      <MyRoutes />
    </ThemeProvider>,
  );
}

function storeUser() {
  localStorage.setItem(
    'my-portfy:_current',
    JSON.stringify({
      username: 'joao',
      fullName: 'João Pedro',
      email: 'joao@example.com',
    }),
  );
}

describe('rotas da conta e guarda da comunidade', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    getCurrentUserMock.mockResolvedValue({
      username: 'joao',
      fullName: 'João Pedro',
      email: 'joao@example.com',
      emailConfirmed: true,
    });
  });

  it('/feed deslogado abre o feed público sem ir ao login', async () => {
    // Deslogado = sem sessão no cookie: o /users/me da abertura falha.
    getCurrentUserMock.mockRejectedValue(new Error('401'));
    renderAt('/feed');
    expect(await screen.findByText('Comunidade MyPortfy')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Entrar para interagir' }),
    ).toHaveAttribute('href', '/signin');
    expect(
      screen.queryByText('Faça login para acessar a comunidade.'),
    ).not.toBeInTheDocument();
  });

  it('/profile logado redireciona ao perfil em /u/:username na aba editar (#368)', async () => {
    storeUser();
    renderAt('/profile');
    await vi.waitFor(() => {
      expect(window.location.pathname).toBe('/u/joao');
      expect(window.location.search).toBe('?aba=editar');
    });
  });

  it('/settings logado redireciona ao perfil na aba configurações (#368)', async () => {
    storeUser();
    renderAt('/settings');
    await vi.waitFor(() => {
      expect(window.location.pathname).toBe('/u/joao');
      expect(window.location.search).toBe('?aba=configuracoes');
    });
  });

  it('/profile deslogado vai ao login com aviso', async () => {
    getCurrentUserMock.mockRejectedValue(new Error('401'));
    renderAt('/profile');
    expect(
      await screen.findByText('Faça login para continuar.'),
    ).toBeInTheDocument();
  });
});

describe('detalhe da publicação por deep link', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    getCurrentUserMock.mockRejectedValue(new Error('401'));
    vi.mocked(getPostById).mockResolvedValue({
      id: 7,
      title: 'Meu projeto',
      content: 'Conteúdo completo da publicação',
      author: { id: 2, username: 'joao', fullName: 'João' },
      categories: [],
      reactionCount: 1,
      reactedByMe: false,
      commentCount: 1,
    } as never);
  });

  it('/post/<publicId> abre o modal da publicação, sem cair na home', async () => {
    renderAt('/post/6e264246-43f9-475d-ac33-970b04ad2daa');
    expect(
      await screen.findByRole('dialog', { name: 'Publicação' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Meu projeto')).toBeInTheDocument();
    expect(window.location.pathname).toBe(
      '/post/6e264246-43f9-475d-ac33-970b04ad2daa',
    );
  });

  it('/post/<numérico> continua abrindo o modal (link legado)', async () => {
    renderAt('/post/7');
    expect(
      await screen.findByRole('dialog', { name: 'Publicação' }),
    ).toBeInTheDocument();
  });
});
