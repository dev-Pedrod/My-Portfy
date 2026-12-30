import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../../test/render';
import { confirmEmailChange } from '../../api/auth';
import { ConfirmNewEmailPage } from '.';

vi.mock('../../api/auth', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../api/auth')>();
  return { ...original, confirmEmailChange: vi.fn() };
});

function renderPage() {
  return renderWithProviders(
    <Routes>
      <Route
        path="/confirmar-novo-email/:token"
        element={<ConfirmNewEmailPage />}
      />
    </Routes>,
    '/confirmar-novo-email/token-do-link',
  );
}

describe('ConfirmNewEmailPage — textos de uma linha (#1101)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sucesso mostra o texto curto e o destino principal para o feed', async () => {
    vi.mocked(confirmEmailChange).mockResolvedValue(undefined as never);
    renderPage();
    expect(vi.mocked(confirmEmailChange)).toHaveBeenCalledWith('token-do-link');
    expect(
      await screen.findByText('Seu login já usa o e-mail novo.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /ir para o feed/i }),
    ).toHaveAttribute('href', '/feed');
  });

  it('erro mostra o texto curto e o destino principal para as Configurações', async () => {
    vi.mocked(confirmEmailChange).mockRejectedValue(new Error('400'));
    renderPage();
    expect(
      await screen.findByText('O link expirou ou já foi usado.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /ir para as configurações/i }),
    ).toHaveAttribute('href', '/settings');
    expect(
      screen.getByRole('link', { name: /voltar para entrar/i }),
    ).toHaveAttribute('href', '/signin');
  });
});
