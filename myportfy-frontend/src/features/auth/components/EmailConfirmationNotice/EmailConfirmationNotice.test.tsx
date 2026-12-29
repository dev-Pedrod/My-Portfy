import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../../test/render';
import type { User } from '../../../../shared/types/user';
import { getCurrentUser } from '../../../profile/api/user';
import { resendConfirmationEmail } from '../../api/auth';
import { EmailConfirmationNotice } from '.';

vi.mock('../../api/auth', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../api/auth')>();
  return { ...original, resendConfirmationEmail: vi.fn() };
});

vi.mock('../../../profile/api/user', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('../../../profile/api/user')>();
  return { ...original, getCurrentUser: vi.fn() };
});

const baseUser = {
  username: 'maria',
  fullName: 'Maria Silva',
  email: 'maria@example.com',
} as User;

describe('EmailConfirmationNotice (#1057)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sem confirmação, mostra o aviso amigável com destino, spam e as duas ações', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      ...baseUser,
      emailConfirmed: false,
    });
    renderWithProviders(<EmailConfirmationNotice />);
    expect(
      await screen.findByText(/enviamos o link para/i),
    ).toBeInTheDocument();
    expect(screen.getByText('maria@example.com')).toBeInTheDocument();
    expect(screen.getByText(/caixa de spam/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /reenviar e-mail/i }),
    ).toBeInTheDocument();
    // O link carrega a intenção de abrir a troca (#1071): as
    // Configurações abrem com o formulário aberto e rolado até ele.
    expect(
      screen.getByRole('link', { name: /trocar e-mail/i }),
    ).toHaveAttribute('href', '/settings?abrir=troca-email');
  });

  it('com a conta confirmada, não renderiza nada', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      ...baseUser,
      emailConfirmed: true,
    });
    const { container } = renderWithProviders(<EmailConfirmationNotice />);
    await vi.waitFor(() =>
      expect(vi.mocked(getCurrentUser)).toHaveBeenCalled(),
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('reenviar com sucesso mostra a confirmação do reenvio', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      ...baseUser,
      emailConfirmed: false,
    });
    vi.mocked(resendConfirmationEmail).mockResolvedValue(undefined as never);
    renderWithProviders(<EmailConfirmationNotice />);
    await userEvent.click(
      await screen.findByRole('button', { name: /reenviar e-mail/i }),
    );
    expect(
      await screen.findByText(/enviamos um novo link para/i),
    ).toBeInTheDocument();
  });

  it('reenviar com falha mostra o erro do reenvio', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      ...baseUser,
      emailConfirmed: false,
    });
    vi.mocked(resendConfirmationEmail).mockRejectedValue(new Error('500'));
    renderWithProviders(<EmailConfirmationNotice />);
    await userEvent.click(
      await screen.findByRole('button', { name: /reenviar e-mail/i }),
    );
    expect(
      await screen.findByText(/não foi possível reenviar o e-mail/i),
    ).toBeInTheDocument();
  });
});
