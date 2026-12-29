import { act, configure, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.setConfig({ testTimeout: 20000 });
configure({ asyncUtilTimeout: 10000 });
import { theme } from '../shared/ui/styles/theme';
import { useAuthStore } from '../features/auth/store';
import {
  authenticate,
  getUserByPublicId,
  logoutSession,
} from '../features/auth/api/auth';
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

vi.mock('../features/auth/api/auth', () => ({
  authenticate: vi.fn(),
  logoutSession: vi.fn(),
  forgotPassword: vi.fn(),
  requestReactivation: vi.fn(),
  reactivateUser: vi.fn(),
  resendConfirmationEmail: vi.fn(),
  confirmAccount: vi.fn(),
  releaseEmailChange: vi.fn(),
  confirmEmailChange: vi.fn(),
  createUser: vi.fn(),
  checkUsernameAvailability: vi.fn(),
  resetPassword: vi.fn(),
  getUserByPublicId: vi.fn(),
}));

vi.mock('../features/auth/api/config', () => ({
  getAuthConfig: vi.fn(async () => ({ captchaRequired: false })),
}));

vi.mock('../features/auth/api/external', () => ({
  getExternalProviders: vi.fn(async () => []),
  externalAuthorizeUrl: (provider: string) =>
    `http://localhost:8080/auth/oauth/${provider.toLowerCase()}/authorize`,
  getExternalIdentities: vi.fn(async () => []),
  unlinkExternalIdentity: vi.fn(),
}));

vi.mock('../features/feed/api/favorites', () => ({
  getFavorites: vi.fn(async () => ({ content: [], nextCursor: null })),
  favoritePost: vi.fn(),
  unfavoritePost: vi.fn(),
}));

const authenticateMock = vi.mocked(authenticate);
const logoutSessionMock = vi.mocked(logoutSession);
const getUserByPublicIdMock = vi.mocked(getUserByPublicId);
const getCurrentUserMock = vi.mocked(getCurrentUser);

const reconciledUser = {
  publicId: 'pub-joao',
  username: 'joao',
  fullName: 'João Pedro',
  email: 'joao@example.com',
  emailConfirmed: true,
};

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

async function loginThroughForm() {
  await userEvent.type(
    screen.getByLabelText(/nome de usuário ou e-mail/i),
    'joao',
  );
  await userEvent.type(screen.getByLabelText(/^senha$/i), 'Senha@123');
  await userEvent.click(screen.getByRole('button', { name: /^entrar$/i }));
}

// Regressão da #1067: o retorno pós-login (state.from) só vale para
// quem tentou abrir página protegida sem sessão. Logout voluntário
// não é esse caso: a sessão cai com a pessoa ainda na rota protegida
// e a guarda não pode gravar o retorno dessa transição.
describe('retorno pós-login (#1067)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    logoutSessionMock.mockResolvedValue({ status: 204 } as never);
    authenticateMock.mockResolvedValue({
      headers: { user_public_id: 'pub-joao' },
      data: {},
    } as never);
    getUserByPublicIdMock.mockResolvedValue(reconciledUser as never);
  });

  it('logout voluntário de página protegida: login seguinte cai no feed, sem convite', async () => {
    storeUser();
    getCurrentUserMock.mockResolvedValue(reconciledUser);
    renderAt('/feed?sort=relevant');
    expect(
      await screen.findByText(
        'Nenhum post por aqui ainda. Que tal publicar o primeiro?',
      ),
    ).toBeInTheDocument();

    await act(async () => {
      await useAuthStore.getState().logout();
    });

    expect(window.location.pathname).toBe('/signin');
    expect(
      await screen.findByLabelText(/nome de usuário ou e-mail/i),
    ).toBeInTheDocument();
    // Quem deslogou por vontade própria não tentou acessar nada:
    // o convite da guarda não aparece.
    expect(
      screen.queryByText('Faça login para continuar.'),
    ).not.toBeInTheDocument();

    await loginThroughForm();

    await vi.waitFor(() => {
      expect(window.location.pathname).toBe('/feed');
    });
    // Sem o ?sort=relevant da página onde o logout aconteceu: o
    // destino é o feed padrão, não a "última página".
    expect(window.location.search).toBe('');
  });

  it('depois do logout, nova tentativa sem login volta a gravar o retorno', async () => {
    storeUser();
    getCurrentUserMock.mockResolvedValue(reconciledUser);
    renderAt('/feed');
    expect(
      await screen.findByText(
        'Nenhum post por aqui ainda. Que tal publicar o primeiro?',
      ),
    ).toBeInTheDocument();

    await act(async () => {
      await useAuthStore.getState().logout();
    });
    expect(
      await screen.findByLabelText(/nome de usuário ou e-mail/i),
    ).toBeInTheDocument();

    // A marca do logout não vaza: já na tela de login, tentar abrir
    // página protegida sem sessão é acesso sem login de novo, com
    // convite e retorno gravados.
    act(() => {
      window.history.pushState({}, '', '/salvos');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(
      await screen.findByText('Faça login para continuar.'),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe('/signin');

    await loginThroughForm();

    await vi.waitFor(() => {
      expect(window.location.pathname).toBe('/salvos');
    });
  });

  it('acesso sem login a página protegida: login volta para a página pedida', async () => {
    getCurrentUserMock.mockRejectedValue(new Error('401'));
    renderAt('/salvos');
    expect(
      await screen.findByText('Faça login para continuar.'),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe('/signin');

    await loginThroughForm();

    await vi.waitFor(() => {
      expect(window.location.pathname).toBe('/salvos');
    });
  });
});
