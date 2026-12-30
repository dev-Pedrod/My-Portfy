import { act, configure, render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.setConfig({ testTimeout: 20000 });
configure({ asyncUtilTimeout: 10000 });
import { theme } from '../shared/ui/styles/theme';
import { useAuthStore } from '../features/auth/store';
import { getPostById } from '../features/feed/api/posts';
import { getPortfolioByUsername } from '../features/portfolio/api/portfolio';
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

vi.mock('../features/portfolio/api/portfolio', () => ({
  getMyPortfolio: vi.fn(),
  getMyPosts: vi.fn(),
  getMyPresets: vi.fn(async () => []),
  createMyPreset: vi.fn(),
  deleteMyPreset: vi.fn(),
  getPortfolioByUsername: vi.fn(),
  registerPortfolioView: vi.fn(async () => undefined),
  saveMyPortfolio: vi.fn(),
  uploadPortfolioCardImage: vi.fn(),
  uploadPortfolioLogo: vi.fn(),
  uploadPortfolioPhoto: vi.fn(),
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

  it('/settings com intenção de abrir a troca preserva o marcador até a aba (#1071)', async () => {
    storeUser();
    renderAt('/settings?abrir=troca-email');
    await vi.waitFor(() => {
      expect(window.location.pathname).toBe('/u/joao');
      expect(window.location.search).toBe(
        '?aba=configuracoes&abrir=troca-email',
      );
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
      // Com foto: o deep link abre o modal em qualquer viewport.
      // Sem foto, no PC ele cai no feed (#1109) — esse desvio é
      // coberto nos testes do PostDetailModal e na jornada E2E.
      imageURL: 'https://exemplo.com/foto.png',
      images: [
        {
          publicId: 'img-1',
          url: 'https://exemplo.com/foto.png',
          position: 0,
        },
      ],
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

describe('portfólio em /p/:username, legado e 404 padrão', () => {
  const mariaPortfolio = {
    publicId: 'portfolio-1',
    username: 'maria',
    displayName: 'Maria Silva',
    headline: 'Olá, eu sou a Maria — crio sites criativos.',
    bio: 'Bio da Maria.',
    photoUrl: null,
    accentColor: '#5CEBAE',
    headingFont: 'Montserrat',
    bodyFont: 'Open Sans',
    sections: [
      {
        id: 1,
        type: 'HERO',
        title: 'Início',
        text: 'Oi!',
        visible: true,
        sortOrder: 0,
        items: [],
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    // Deslogado: o portfólio público não pede login.
    getCurrentUserMock.mockRejectedValue(new Error('401'));
    vi.mocked(getPortfolioByUsername).mockResolvedValue(
      mariaPortfolio as never,
    );
  });

  it('/p/:username abre o portfólio público', async () => {
    renderAt('/p/maria');
    expect(await screen.findByText('Maria Silva')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/p/maria');
    expect(vi.mocked(getPortfolioByUsername)).toHaveBeenCalledWith('maria');
  });

  it('/:username legado redireciona para /p/:username', async () => {
    renderAt('/maria');
    expect(await screen.findByText('Maria Silva')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/p/maria');
  });

  it('/ab (2 caracteres) cai no 404 padrão, sem redirect nem consulta (#965)', async () => {
    renderAt('/ab');
    expect(
      await screen.findByText('Página não encontrada'),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe('/ab');
    expect(vi.mocked(getPortfolioByUsername)).not.toHaveBeenCalled();
  });

  it('segmento de 17 caracteres cai no 404 padrão, sem redirect nem consulta (#965)', async () => {
    renderAt('/abcdefghijklmnopq');
    expect(
      await screen.findByText('Página não encontrada'),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe('/abcdefghijklmnopq');
    expect(vi.mocked(getPortfolioByUsername)).not.toHaveBeenCalled();
  });

  it('/abc (3 caracteres) mantém o redirect legado para /p/:username (#965)', async () => {
    renderAt('/abc');
    expect(await screen.findByText('Maria Silva')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/p/abc');
    expect(vi.mocked(getPortfolioByUsername)).toHaveBeenCalledWith('abc');
  });

  it('segmento de 16 caracteres mantém o redirect legado para /p/:username (#965)', async () => {
    renderAt('/abcdefghijklmnop');
    expect(await screen.findByText('Maria Silva')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/p/abcdefghijklmnop');
    expect(vi.mocked(getPortfolioByUsername)).toHaveBeenCalledWith(
      'abcdefghijklmnop',
    );
  });

  it('/bia%20 (espaço codificado no fim) redireciona para /p/bia, com o segmento aparado (#985)', async () => {
    renderAt('/bia%20');
    expect(await screen.findByText('Maria Silva')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/p/bia');
    expect(vi.mocked(getPortfolioByUsername)).toHaveBeenCalledWith('bia');
  });

  it('/%20lara (espaço codificado no início) redireciona para /p/lara, com o segmento aparado (#985)', async () => {
    renderAt('/%20lara');
    expect(await screen.findByText('Maria Silva')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/p/lara');
    expect(vi.mocked(getPortfolioByUsername)).toHaveBeenCalledWith('lara');
  });

  it('/ab%20 (fora da régua com espaço codificado) cai no 404 padrão, sem redirect nem consulta (#985)', async () => {
    renderAt('/ab%20');
    expect(
      await screen.findByText('Página não encontrada'),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe('/ab%20');
    expect(vi.mocked(getPortfolioByUsername)).not.toHaveBeenCalled();
  });

  it('segmento de 17 caracteres com espaço codificado cai no 404 padrão, sem redirect nem consulta (#985)', async () => {
    renderAt('/abcdefghijklmnopq%20');
    expect(
      await screen.findByText('Página não encontrada'),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe('/abcdefghijklmnopq%20');
    expect(vi.mocked(getPortfolioByUsername)).not.toHaveBeenCalled();
  });

  it('/privacy cai na página 404 padrão, sem consultar portfólio', async () => {
    renderAt('/privacy');
    expect(
      await screen.findByText('Página não encontrada'),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe('/privacy');
    expect(vi.mocked(getPortfolioByUsername)).not.toHaveBeenCalled();
  });

  it('endereço de vários segmentos desconhecidos cai no 404 padrão', async () => {
    renderAt('/alguma/coisa');
    expect(
      await screen.findByText('Página não encontrada'),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe('/alguma/coisa');
  });

  it('/p/:username inexistente mantém o 404 específico do portfólio', async () => {
    vi.mocked(getPortfolioByUsername).mockRejectedValue({
      response: { status: 404 },
    });
    renderAt('/p/ninguem');
    expect(
      await screen.findByText(/portfólio não encontrado/i),
    ).toBeInTheDocument();
    expect(screen.queryByText('Página não encontrada')).not.toBeInTheDocument();
  });
});
