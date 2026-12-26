import { act, configure, render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.setConfig({ testTimeout: 20000 });
configure({ asyncUtilTimeout: 10000 });
import { theme } from '../shared/ui/styles/theme';
import { useAuthStore } from '../features/auth/store';
import { getPostById } from '../features/feed/api/posts';
import { getCurrentUser } from '../features/profile/api/user';
import { MyRoutes } from '.';

vi.mock('../features/feed/api/posts', () => ({
  getAllPosts: vi.fn(async () => ({ content: [], nextCursor: null })),
  getPostById: vi.fn(),
  deletePost: vi.fn(),
  deletePostImage: vi.fn(),
  addPostImage: vi.fn(),
  removePostImage: vi.fn(),
  updatePostImageCrop: vi.fn(),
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

const reconciledUser = {
  username: 'joao',
  fullName: 'João Pedro',
  email: 'joao@example.com',
  emailConfirmed: true,
};

/** /users/me sob controle do teste: a reconciliação fica pendente
 * até resolve/reject serem chamados. */
function pendingCurrentUser() {
  let resolve!: (user: unknown) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<unknown>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  getCurrentUserMock.mockReturnValue(promise as never);
  return { resolve, reject };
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

  it('/feed deslogado vai ao login com convite, sem erro de sessão (#601)', async () => {
    // Deslogado = sem sessão no cookie: o /users/me da abertura falha.
    getCurrentUserMock.mockRejectedValue(new Error('401'));
    renderAt('/feed');
    expect(
      await screen.findByText('Faça login para continuar.'),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe('/signin');
  });

  it('/u/:username deslogado vai ao login com convite (#601)', async () => {
    getCurrentUserMock.mockRejectedValue(new Error('401'));
    renderAt('/u/joao');
    expect(
      await screen.findByText('Faça login para continuar.'),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe('/signin');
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
    // Logado: a sessão reconcilia com o /users/me.
    storeUser();
    getCurrentUserMock.mockResolvedValue({
      username: 'joao',
      fullName: 'João Pedro',
      email: 'joao@example.com',
      emailConfirmed: true,
    });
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

  // Regressão da #564 — coberto por este teste (auditoria #734).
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

  it('/post/<publicId> deslogado vai ao login com convite e sem modal (#601)', async () => {
    localStorage.clear();
    getCurrentUserMock.mockRejectedValue(new Error('401'));
    renderAt('/post/6e264246-43f9-475d-ac33-970b04ad2daa?comment=31');
    expect(
      await screen.findByText('Faça login para continuar.'),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe('/signin');
    expect(
      screen.queryByRole('dialog', { name: 'Publicação' }),
    ).not.toBeInTheDocument();
  });
});

describe('retorno do login social (#641)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    getCurrentUserMock.mockResolvedValue(reconciledUser);
  });

  it('guarda aguarda a reconciliação: pendente mostra loading e não redireciona', async () => {
    const pending = pendingCurrentUser();
    renderAt('/feed');

    // Sem usuário salvo e com o /users/me em voo, a guarda não
    // decide: fica no loading, na rota, sem mandar ao login.
    expect(screen.getByLabelText('Carregando...')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/feed');
    expect(
      screen.queryByText('Faça login para continuar.'),
    ).not.toBeInTheDocument();

    pending.resolve(reconciledUser);
    expect(
      await screen.findByText(
        'Nenhum post por aqui ainda. Que tal publicar o primeiro?',
      ),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe('/feed');
  });

  it('guarda só manda ao login depois da reconciliação sem sessão', async () => {
    const pending = pendingCurrentUser();
    renderAt('/feed');
    expect(screen.getByLabelText('Carregando...')).toBeInTheDocument();

    pending.reject(new Error('401'));
    expect(
      await screen.findByText('Faça login para continuar.'),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe('/signin');
  });

  it('/signin com usuário autenticado vai ao feed, sem ficar no formulário', async () => {
    storeUser();
    renderAt('/signin');
    await vi.waitFor(() => {
      expect(window.location.pathname).toBe('/feed');
    });
  });

  it('/signup com usuário autenticado vai ao feed', async () => {
    storeUser();
    renderAt('/signup');
    await vi.waitFor(() => {
      expect(window.location.pathname).toBe('/feed');
    });
  });

  it('/signin reconhece a sessão que chega na reconciliação e sai do formulário', async () => {
    // O cenário do bug: a pessoa cai no /signin (retorno do
    // provedor) sem usuário salvo; quando o /users/me reconhece a
    // sessão do cookie, ela é levada ao feed.
    const pending = pendingCurrentUser();
    renderAt('/signin');
    expect(
      screen.queryByLabelText(/nome de usuário ou e-mail/i),
    ).not.toBeInTheDocument();
    expect(window.location.pathname).toBe('/signin');

    pending.resolve(reconciledUser);
    await vi.waitFor(() => {
      expect(window.location.pathname).toBe('/feed');
    });
  });

  it('sessão reconhecida já no /signin volta ao destino guardado pela guarda', async () => {
    getCurrentUserMock.mockRejectedValue(new Error('401'));
    renderAt('/feed?scope=following');
    expect(
      await screen.findByText('Faça login para continuar.'),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe('/signin');

    act(() => {
      useAuthStore.getState().setUser(reconciledUser as never);
    });
    await vi.waitFor(() => {
      expect(window.location.pathname).toBe('/feed');
      expect(window.location.search).toBe('?scope=following');
    });
  });
});
