import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AuthState } from '../../../auth/store';
import { renderWithProviders, seedAuth } from '../../../../test/render';
import { ToastProvider } from '../../../../shared/ui/toast';
import { reportContent } from '../../api/moderation';
import { ReportDialog } from '.';

vi.mock('../../api/moderation', () => ({
  reportContent: vi.fn(),
  getModerationQueue: vi.fn(),
  getModerationLog: vi.fn(),
  moderationAction: vi.fn(),
}));

const reportMock = vi.mocked(reportContent);

const authValue: AuthState = {
  user: { publicId: 'user-1', username: 'maria' } as AuthState['user'],
  authenticated: true,
  loading: false,
  login: vi.fn(async () => undefined),
  logout: vi.fn(async () => undefined),
  setUser: vi.fn(),
  restore: vi.fn(),
};

describe('ReportDialog (denúncia)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    reportMock.mockResolvedValue(undefined);
  });

  it('envia motivo da lista fechada com detalhe opcional', async () => {
    const onClose = vi.fn();
    renderWithProviders(
      <>
        {seedAuth(authValue)}
        <ToastProvider>
          <ReportDialog
            targetType="POST"
            targetPublicId="post-42"
            onClose={onClose}
          />
        </ToastProvider>
      </>,
      '/feed',
    );
    expect(
      screen.getByRole('dialog', { name: 'Denunciar publicação' }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText('Assédio'));
    await userEvent.type(
      screen.getByLabelText('Detalhes da denúncia (opcional)'),
      'Perseguição nos comentários.',
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Enviar denúncia' }),
    );
    expect(reportMock).toHaveBeenCalledWith({
      targetType: 'POST',
      targetPublicId: 'post-42',
      reason: 'HARASSMENT',
      details: 'Perseguição nos comentários.',
    });
    expect(onClose).toHaveBeenCalled();
    expect(await screen.findByText(/denúncia enviada/i)).toBeInTheDocument();
  });

  it('guarda de estilo (#1036): detalhes e radios usam os tokens do tema', () => {
    renderWithProviders(
      <>
        {seedAuth(authValue)}
        <ToastProvider>
          <ReportDialog
            targetType="POST"
            targetPublicId="post-42"
            onClose={vi.fn()}
          />
        </ToastProvider>
      </>,
      '/feed',
    );
    // Tema claro: surfaceSunken = #FCFCFC; mintDark = #0E7A4F.
    const details = screen.getByLabelText('Detalhes da denúncia (opcional)');
    expect(getComputedStyle(details).backgroundColor).toBe(
      'rgb(252, 252, 252)',
    );
    const selected = screen.getByLabelText('Spam');
    const unselected = screen.getByLabelText('Assédio');
    expect(getComputedStyle(selected).appearance).toBe('none');
    expect(getComputedStyle(selected).backgroundColor).toBe('rgb(14, 122, 79)');
    expect(getComputedStyle(unselected).backgroundColor).toBe(
      'rgb(252, 252, 252)',
    );
  });

  it('erro do servidor aparece sem fechar o diálogo', async () => {
    reportMock.mockRejectedValue({
      isAxiosError: true,
      response: {
        status: 409,
        data: { message: 'Você já denunciou este conteúdo.' },
      },
    });
    const onClose = vi.fn();
    renderWithProviders(
      <>
        {seedAuth(authValue)}
        <ToastProvider>
          <ReportDialog
            targetType="COMMENT"
            targetPublicId="comment-9"
            onClose={onClose}
          />
        </ToastProvider>
      </>,
      '/feed',
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Enviar denúncia' }),
    );
    expect(
      await screen.findByText(/já denunciou este conteúdo/i),
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});
