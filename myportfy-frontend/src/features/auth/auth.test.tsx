import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.setConfig({ testTimeout: 20000 });
import { renderWithProviders } from '../../test/render';
import { getCurrentUser } from '../profile/api/user';
import { logoutSession } from './api/auth';
import { AuthProvider } from './components/AuthProvider';
import { useAuth } from './hooks/useAuth';
import { ToastProvider } from '../../shared/ui/toast';

vi.mock('../../shared/api/client', () => ({
  refreshSession: vi.fn().mockResolvedValue(undefined),
  setUnauthorizedHandler: vi.fn(),
}));

vi.mock('./api/auth', () => ({
  authenticate: vi.fn(),
  logoutSession: vi.fn(),
  forgotPassword: vi.fn(),
  resendConfirmationEmail: vi.fn(),
  getUserByPublicId: vi.fn(),
}));

vi.mock('../profile/api/user', () => ({
  getCurrentUser: vi.fn(),
}));

const logoutSessionMock = vi.mocked(logoutSession);
const getCurrentUserMock = vi.mocked(getCurrentUser);

const LogoutButton = () => {
  const { logout, user } = useAuth();
  return (
    <>
      <span>{user ? `logado:${user.username}` : 'deslogado'}</span>
      <button type="button" onClick={() => void logout()}>
        Sair
      </button>
    </>
  );
};

const SessionProbe = () => {
  const { user, loading } = useAuth();
  if (loading) return <span>carregando</span>;
  return <span>{user ? `logado:${user.username}` : 'deslogado'}</span>;
};

function renderProbe() {
  return renderWithProviders(
    <ToastProvider>
      <AuthProvider>
        <Routes>
          <Route path="/feed" element={<SessionProbe />} />
        </Routes>
      </AuthProvider>
    </ToastProvider>,
    '/feed',
  );
}

function renderAuth() {
  localStorage.setItem(
    'my-portfy:_current',
    JSON.stringify({
      username: 'joao',
      fullName: 'João',
      email: 'joao@example.com',
    }),
  );
  return renderWithProviders(
    <ToastProvider>
      <AuthProvider>
        <Routes>
          <Route path="/feed" element={<LogoutButton />} />
          <Route path="/signin" element={<p>Tela de login</p>} />
        </Routes>
      </AuthProvider>
    </ToastProvider>,
    '/feed',
  );
}

describe('logout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    getCurrentUserMock.mockRejectedValue(new Error('sem sessão'));
  });

  it('limpa estado, redireciona e confirma mesmo se a API falhar', async () => {
    logoutSessionMock.mockRejectedValueOnce(new Error('403'));
    renderAuth();
    expect(await screen.findByText('logado:joao')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Sair' }));

    expect(await screen.findByText('Tela de login')).toBeInTheDocument();
    expect(screen.getByText(/sessão encerrada/i)).toBeInTheDocument();
    expect(localStorage.getItem('my-portfy:_current')).toBeNull();
  });

  // Regressão da #321 — coberto por este teste (auditoria #734).
  it('logout apaga rascunho e sessão, mantém só preferência', async () => {
    logoutSessionMock.mockResolvedValueOnce({ status: 204 } as never);
    renderAuth();
    await screen.findByText('logado:joao');
    localStorage.setItem('my-portfy:_portfolio-draft', '{"draft":1}');
    sessionStorage.setItem('my-portfy:_current', '{}');
    localStorage.setItem('my-portfy:feed-sort', 'relevant');

    await userEvent.click(screen.getByRole('button', { name: 'Sair' }));

    expect(await screen.findByText('Tela de login')).toBeInTheDocument();
    expect(localStorage.getItem('my-portfy:_current')).toBeNull();
    expect(localStorage.getItem('my-portfy:_portfolio-draft')).toBeNull();
    expect(sessionStorage.getItem('my-portfy:_current')).toBeNull();
    // Preferência não sensível documentada permanece.
    expect(localStorage.getItem('my-portfy:feed-sort')).toBe('relevant');
  });

  it('encerra a sessão na API no caminho feliz', async () => {
    logoutSessionMock.mockResolvedValueOnce({ status: 204 } as never);
    renderAuth();
    await screen.findByText('logado:joao');

    await userEvent.click(screen.getByRole('button', { name: 'Sair' }));

    expect(logoutSessionMock).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Tela de login')).toBeInTheDocument();
    expect(screen.getByText(/sessão encerrada/i)).toBeInTheDocument();
  });
});

describe('reconciliação da sessão com o cookie (login social)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('troca o usuário salvo pelo dono da sessão do cookie', async () => {
    getCurrentUserMock.mockResolvedValue({
      id: 9,
      username: 'maria',
      fullName: 'Maria',
    } as never);
    renderAuth();
    expect(await screen.findByText('logado:maria')).toBeInTheDocument();
    expect(
      JSON.parse(localStorage.getItem('my-portfy:_current')!).username,
    ).toBe('maria');
  });

  it('reconhece a sessão mesmo sem usuário salvo (primeiro login social)', async () => {
    getCurrentUserMock.mockResolvedValue({
      id: 9,
      username: 'maria',
      fullName: 'Maria',
    } as never);
    renderWithProviders(
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/feed" element={<LogoutButton />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>,
      '/feed',
    );
    expect(await screen.findByText('logado:maria')).toBeInTheDocument();
  });

  it('sem sessão no cookie, mantém o usuário salvo como estava', async () => {
    getCurrentUserMock.mockRejectedValue(new Error('401'));
    renderAuth();
    expect(await screen.findByText('logado:joao')).toBeInTheDocument();
  });

  it('mantém o loading até a reconciliação terminar (#641)', async () => {
    let resolveMe!: (user: unknown) => void;
    getCurrentUserMock.mockReturnValue(
      new Promise<unknown>((resolve) => {
        resolveMe = resolve;
      }) as never,
    );
    renderProbe();
    expect(await screen.findByText('carregando')).toBeInTheDocument();

    resolveMe({ id: 9, username: 'maria', fullName: 'Maria' });
    expect(await screen.findByText('logado:maria')).toBeInTheDocument();
  });

  it('encerra o loading sem sessão quando a reconciliação falha (#641)', async () => {
    getCurrentUserMock.mockRejectedValue(new Error('401'));
    renderProbe();
    expect(await screen.findByText('deslogado')).toBeInTheDocument();
  });
});
