import { configure, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.setConfig({ testTimeout: 20000 });
configure({ asyncUtilTimeout: 10000 });

import { type AuthState } from '../../../auth/store';
import { ToastProvider } from '../../../../shared/ui/toast';
import { resendConfirmationEmail } from '../../../auth/api/auth';
import { getCurrentUser, updateCurrentUser } from '../../api/user';
import { renderWithProviders, seedAuth } from '../../../../test/render';
import type { User } from '../../../../shared/types/user';
import { ProfilePage } from '.';

vi.mock('../../api/user', () => ({
  getCurrentUser: vi.fn(),
  updateCurrentUser: vi.fn(),
  changePassword: vi.fn(),
  uploadProfilePicture: vi.fn(),
  deleteProfilePicture: vi.fn(),
}));
vi.mock('../../../auth/api/auth', () => ({
  resendConfirmationEmail: vi.fn(),
}));

const getCurrentUserMock = vi.mocked(getCurrentUser);
const updateCurrentUserMock = vi.mocked(updateCurrentUser);

const me: User = {
  publicId: 'user-1',
  username: 'joao',
  fullName: 'João Pedro',
  email: 'joao@example.com',
  birthDate: '1998-05-10',
  emailConfirmed: true,
  version: 2,
};

const conflictError = {
  isAxiosError: true,
  response: {
    status: 409,
    data: {
      code: 'EDIT_CONFLICT',
      message:
        'Este conteúdo foi alterado em outro lugar. Recarregue para ver a versão atual.',
    },
  },
};

function renderProfile() {
  const value: AuthState = {
    user: me,
    authenticated: true,
    loading: false,
    login: vi.fn(async () => undefined),
    logout: vi.fn(async () => undefined),
    setUser: vi.fn(),
    restore: vi.fn(),
  };
  return renderWithProviders(
    <ToastProvider>
      <>
        {seedAuth(value)}
        <ProfilePage />
      </>
    </ToastProvider>,
    '/profile',
  );
}

describe('ProfilePage - conflito de edição (#665)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Carregamento: versão 2. Recarregar após o conflito: versão 5.
    getCurrentUserMock
      .mockResolvedValueOnce(me)
      .mockResolvedValue({ ...me, version: 5 });
    vi.mocked(resendConfirmationEmail).mockResolvedValue({} as never);
    updateCurrentUserMock
      .mockRejectedValueOnce(conflictError)
      .mockResolvedValue({ ...me, fullName: 'João Pedro Novo', version: 6 });
  });

  it('409 mantém os dados digitados, avisa inline e o próximo salvar usa a versão recarregada', async () => {
    renderProfile();

    const name = await screen.findByDisplayValue('João Pedro');
    await userEvent.clear(name);
    await userEvent.type(name, 'João Pedro Novo');
    await userEvent.click(
      screen.getByRole('button', { name: /salvar alterações/i }),
    );

    expect(updateCurrentUserMock).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ fullName: 'João Pedro Novo', version: 2 }),
    );
    // Aviso inline e o texto digitado continua no campo.
    expect(
      await screen.findByText(/foi alterado em outro lugar/i),
    ).toBeInTheDocument();
    expect(screen.getByDisplayValue('João Pedro Novo')).toBeInTheDocument();
    // O "me" foi recarregado para pegar a versão atual.
    await waitFor(() => expect(getCurrentUserMock).toHaveBeenCalledTimes(2));

    await userEvent.click(
      screen.getByRole('button', { name: /salvar alterações/i }),
    );

    expect(updateCurrentUserMock).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ fullName: 'João Pedro Novo', version: 5 }),
    );
    expect(
      await screen.findByText(/perfil atualizado com sucesso/i),
    ).toBeInTheDocument();
  });
});
