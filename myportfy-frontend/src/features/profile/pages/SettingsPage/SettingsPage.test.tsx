import { configure, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.setConfig({ testTimeout: 20000 });
configure({ asyncUtilTimeout: 10000 });
import { type AuthState } from '../../../auth/store';
import { ToastProvider } from '../../../../shared/ui/toast';
import { ThemeModeProvider } from '../../../../shared/ui/styles/theme-mode';
import {
  changePassword,
  deleteAccount,
  getCurrentUser,
  updateCurrentUser,
} from '../../api/user';
import { renderWithProviders, seedAuth } from '../../../../test/render';
import type { User } from '../../../../shared/types/user';
import { SettingsPage } from '.';

vi.mock('../../api/user', () => ({
  getCurrentUser: vi.fn(),
  updateCurrentUser: vi.fn(),
  changePassword: vi.fn(),
  deleteAccount: vi.fn(),
}));

const changePasswordMock = vi.mocked(changePassword);
const getCurrentUserMock = vi.mocked(getCurrentUser);
const updateCurrentUserMock = vi.mocked(updateCurrentUser);
const deleteAccountMock = vi.mocked(deleteAccount);
const logoutMock = vi.fn(async () => undefined);

const me: User = {
  publicId: 'user-1',
  username: 'joao',
  fullName: 'João Pedro',
  email: 'joao@example.com',
  emailConfirmed: true,
};

function renderSettings(embedded = false) {
  const value: AuthState = {
    user: me,
    authenticated: true,
    loading: false,
    login: vi.fn(async () => undefined),
    logout: logoutMock,
    setUser: vi.fn(),
    restore: vi.fn(),
  };
  return renderWithProviders(
    <ToastProvider>
      <>
        {seedAuth(value)}
        <SettingsPage embedded={embedded} />
      </>
    </ToastProvider>,
    embedded ? '/u/joao' : '/settings',
  );
}

async function fillPasswords(current: string, next: string, confirm: string) {
  await userEvent.type(screen.getByLabelText('Senha atual'), current);
  await userEvent.type(screen.getByLabelText('Nova senha'), next);
  await userEvent.type(screen.getByLabelText('Confirme a nova senha'), confirm);
}

describe('SettingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getCurrentUserMock.mockResolvedValue(me);
  });

  it('mostra os dados básicos da conta', async () => {
    renderSettings();
    expect(
      await screen.findByRole('heading', { name: 'Configurações' }),
    ).toBeInTheDocument();
    expect(screen.getByText('joao@example.com')).toBeInTheDocument();
    expect(screen.getByText('João Pedro')).toBeInTheDocument();
  });

  it('contador de visualizações: padrão Todos e troca para Só eu salva na conta (#622)', async () => {
    getCurrentUserMock.mockResolvedValue({
      ...me,
      viewCountVisibility: 'PUBLIC',
    });
    updateCurrentUserMock.mockResolvedValue({
      ...me,
      viewCountVisibility: 'ONLY_AUTHOR',
    });
    renderSettings();
    expect(
      await screen.findByText('Contador de visualizações'),
    ).toBeInTheDocument();
    const todos = screen.getByRole('button', { name: 'Todos' });
    const soEu = screen.getByRole('button', { name: 'Só eu' });
    await waitFor(() => expect(todos).toHaveAttribute('aria-pressed', 'true'));
    expect(soEu).toHaveAttribute('aria-pressed', 'false');

    await userEvent.click(soEu);

    expect(updateCurrentUserMock).toHaveBeenCalledWith(
      expect.objectContaining({
        fullName: 'João Pedro',
        viewCountVisibility: 'ONLY_AUTHOR',
      }),
    );
    expect(
      await screen.findByText(
        'Contador de visualizações visível só para você.',
      ),
    ).toBeInTheDocument();
    expect(soEu).toHaveAttribute('aria-pressed', 'true');
  });

  it('contador de visualizações: padrão novo é Só eu, com o texto do padrão por publicação (#853)', async () => {
    getCurrentUserMock.mockResolvedValue({
      ...me,
      viewCountVisibility: 'ONLY_AUTHOR',
    });
    renderSettings();
    expect(
      await screen.findByText('Contador de visualizações'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/É o padrão de todas elas; em uma publicação/),
    ).toBeInTheDocument();
    const todos = screen.getByRole('button', { name: 'Todos' });
    const soEu = screen.getByRole('button', { name: 'Só eu' });
    await waitFor(() => expect(soEu).toHaveAttribute('aria-pressed', 'true'));
    expect(todos).toHaveAttribute('aria-pressed', 'false');
  });

  it('aparência: sol/lua em ícone e Sistema em texto, seleção por aria-pressed e persistência', async () => {
    window.localStorage.clear();
    const value: AuthState = {
      user: me,
      authenticated: true,
      loading: false,
      login: vi.fn(async () => undefined),
      logout: logoutMock,
      setUser: vi.fn(),
      restore: vi.fn(),
    };
    renderWithProviders(
      <ThemeModeProvider>
        <ToastProvider>
          <>
            {seedAuth(value)}
            <SettingsPage />
          </>
        </ToastProvider>
      </ThemeModeProvider>,
      '/settings',
    );
    const group = await screen.findByRole('group', { name: 'Aparência' });
    const claro = within(group).getByRole('button', { name: 'Claro' });
    const escuro = within(group).getByRole('button', { name: 'Escuro' });
    const sistema = within(group).getByRole('button', { name: 'Sistema' });
    expect(claro).toHaveAttribute('aria-pressed', 'true');
    expect(escuro).toHaveAttribute('aria-pressed', 'false');
    expect(sistema).toHaveAttribute('aria-pressed', 'false');

    await userEvent.click(escuro);
    expect(escuro).toHaveAttribute('aria-pressed', 'true');
    expect(claro).toHaveAttribute('aria-pressed', 'false');
    expect(window.localStorage.getItem('myportfy:theme-mode')).toBe('dark');

    await userEvent.click(sistema);
    expect(sistema).toHaveAttribute('aria-pressed', 'true');
    expect(escuro).toHaveAttribute('aria-pressed', 'false');
    expect(window.localStorage.getItem('myportfy:theme-mode')).toBe('system');

    await userEvent.click(claro);
    expect(claro).toHaveAttribute('aria-pressed', 'true');
    expect(window.localStorage.getItem('myportfy:theme-mode')).toBe('light');
  });

  it('valida confirmação diferente sem chamar a API', async () => {
    renderSettings();
    await fillPasswords('Senha123', 'NovaSenha@456', 'Outra456');
    await userEvent.click(
      screen.getByRole('button', { name: /alterar senha/i }),
    );

    expect(
      await screen.findByText(/as senhas devem ser iguais/i),
    ).toBeInTheDocument();
    expect(changePasswordMock).not.toHaveBeenCalled();
  });

  it('troca a senha, limpa os campos e confirma com toast', async () => {
    changePasswordMock.mockResolvedValue({ status: 200 } as never);
    renderSettings();
    await fillPasswords('Senha123', 'NovaSenha@456', 'NovaSenha@456');
    await userEvent.click(
      screen.getByRole('button', { name: /alterar senha/i }),
    );

    expect(changePasswordMock).toHaveBeenCalledWith({
      currentPassword: 'Senha123',
      newPassword: 'NovaSenha@456',
      confirmPassword: 'NovaSenha@456',
    });
    expect(
      await screen.findByText(/senha alterada com sucesso/i),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Senha atual')).toHaveValue('');
  });

  it('exibe a mensagem da API quando a senha atual está errada', async () => {
    changePasswordMock.mockRejectedValueOnce(
      new AxiosError('Bad Request', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 400,
        statusText: 'Bad Request',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { message: 'A senha atual está incorreta.' },
      }),
    );
    renderSettings();
    await fillPasswords('Errada123', 'NovaSenha@456', 'NovaSenha@456');
    await userEvent.click(
      screen.getByRole('button', { name: /alterar senha/i }),
    );

    expect(
      await screen.findByText('A senha atual está incorreta.'),
    ).toBeInTheDocument();
  });

  it('excluir conta: cancelar a confirmação não chama a API (#754)', async () => {
    renderSettings();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Excluir minha conta' }),
    );
    const dialog = await screen.findByRole('alertdialog');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Cancelar' }),
    );

    expect(deleteAccountMock).not.toHaveBeenCalled();
    expect(logoutMock).not.toHaveBeenCalled();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('excluir conta: confirmar chama o DELETE pelo publicId e encerra a sessão (#754)', async () => {
    deleteAccountMock.mockResolvedValue(undefined);
    renderSettings();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Excluir minha conta' }),
    );
    const dialog = await screen.findByRole('alertdialog');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Confirmar' }),
    );

    expect(deleteAccountMock).toHaveBeenCalledWith('user-1');
    expect(logoutMock).toHaveBeenCalled();
  });

  it('membro desde: com createdAt na conta, exibe a data de criação formatada (#964)', async () => {
    getCurrentUserMock.mockResolvedValue({
      ...me,
      createdAt: '2021-12-13T10:15:00',
    });
    renderSettings();
    expect(await screen.findByText('Membro desde')).toBeInTheDocument();
    expect(screen.getByText('13/12/2021')).toBeInTheDocument();
  });

  it('membro desde: sem createdAt na conta, a linha não aparece (#964)', async () => {
    renderSettings();
    expect(
      await screen.findByRole('heading', { name: 'Configurações' }),
    ).toBeInTheDocument();
    expect(screen.getByText('joao@example.com')).toBeInTheDocument();
    expect(screen.queryByText('Membro desde')).not.toBeInTheDocument();
  });

  // Regressão da #1069: como aba do perfil (embutida), montar a
  // página rolava ao topo e a troca de aba perdia a posição de
  // quem estava no perfil. Solta, o abrir no topo da #841 fica.
  it('embutida como aba do perfil, montar não rola ao topo (#1069)', async () => {
    const scrollSpy = vi
      .spyOn(window, 'scrollTo')
      .mockImplementation(() => undefined);
    renderSettings(true);

    expect(await screen.findByText('joao@example.com')).toBeInTheDocument();
    expect(scrollSpy).not.toHaveBeenCalledWith(0, 0);
    scrollSpy.mockRestore();
  });

  it('solta, montar continua rolando ao topo (#1069)', async () => {
    const scrollSpy = vi
      .spyOn(window, 'scrollTo')
      .mockImplementation(() => undefined);
    renderSettings();

    expect(
      await screen.findByRole('heading', { name: 'Configurações' }),
    ).toBeInTheDocument();
    expect(scrollSpy).toHaveBeenCalledWith(0, 0);
    scrollSpy.mockRestore();
  });
});
