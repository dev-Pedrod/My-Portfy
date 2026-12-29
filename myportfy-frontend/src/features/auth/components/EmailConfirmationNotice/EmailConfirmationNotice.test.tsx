import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../../test/render';
import { resendConfirmationEmail } from '../../api/auth';
import { EmailConfirmationNotice } from '.';

vi.mock('../../api/auth', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../api/auth')>();
  return { ...original, resendConfirmationEmail: vi.fn() };
});

describe('EmailConfirmationNotice (#1052)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('mostra o motivo e o botão de reenvio', () => {
    renderWithProviders(<EmailConfirmationNotice />);
    expect(
      screen.getByText(/você precisa confirmar seu e-mail/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /reenviar e-mail de confirmação/i }),
    ).toBeInTheDocument();
  });

  it('reenviar com sucesso mostra a confirmação do reenvio', async () => {
    vi.mocked(resendConfirmationEmail).mockResolvedValue(undefined as never);
    renderWithProviders(<EmailConfirmationNotice />);
    await userEvent.click(
      screen.getByRole('button', { name: /reenviar e-mail de confirmação/i }),
    );
    expect(
      await screen.findByText(/enviamos um novo e-mail de confirmação/i),
    ).toBeInTheDocument();
  });

  it('reenviar com falha mostra o erro do reenvio', async () => {
    vi.mocked(resendConfirmationEmail).mockRejectedValue(new Error('500'));
    renderWithProviders(<EmailConfirmationNotice />);
    await userEvent.click(
      screen.getByRole('button', { name: /reenviar e-mail de confirmação/i }),
    );
    expect(
      await screen.findByText(/não foi possível reenviar o e-mail/i),
    ).toBeInTheDocument();
  });
});
