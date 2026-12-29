import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../../test/render';
import { confirmAccount } from '../../api/auth';
import { ConfirmEmailPage } from '.';

vi.mock('../../api/auth', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../api/auth')>();
  return { ...original, confirmAccount: vi.fn() };
});

function renderPage() {
  return renderWithProviders(
    <Routes>
      <Route path="/confirmar-email/:token" element={<ConfirmEmailPage />} />
    </Routes>,
    '/confirmar-email/token-do-link',
  );
}

describe('ConfirmEmailPage (#1057)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('token válido mostra o sucesso e o caminho para o feed', async () => {
    vi.mocked(confirmAccount).mockResolvedValue(undefined as never);
    renderPage();
    expect(vi.mocked(confirmAccount)).toHaveBeenCalledWith('token-do-link');
    expect(await screen.findByText(/e-mail confirmado/i)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /ir para o feed/i }),
    ).toHaveAttribute('href', '/feed');
  });

  it('token inválido mostra o erro com saída', async () => {
    vi.mocked(confirmAccount).mockRejectedValue(new Error('400'));
    renderPage();
    expect(
      await screen.findByText(/este link não vale mais/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /voltar para entrar/i }),
    ).toHaveAttribute('href', '/signin');
  });
});
