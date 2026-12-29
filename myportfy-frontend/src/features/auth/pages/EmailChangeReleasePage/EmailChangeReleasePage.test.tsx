import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../../test/render';
import { releaseEmailChange } from '../../api/auth';
import { EmailChangeReleasePage } from '.';

vi.mock('../../api/auth', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../api/auth')>();
  return { ...original, releaseEmailChange: vi.fn() };
});

function renderPage() {
  return renderWithProviders(
    <Routes>
      <Route
        path="/confirmar-troca-email/:token"
        element={<EmailChangeReleasePage />}
      />
    </Routes>,
    '/confirmar-troca-email/token-do-link',
  );
}

describe('EmailChangeReleasePage — textos de uma linha (#1101)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sucesso mostra o texto curto e o destino principal para o feed', async () => {
    vi.mocked(releaseEmailChange).mockResolvedValue(undefined as never);
    renderPage();
    expect(vi.mocked(releaseEmailChange)).toHaveBeenCalledWith('token-do-link');
    expect(
      await screen.findByText('Enviamos a confirmação para o e-mail novo.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /ir para o feed/i }),
    ).toHaveAttribute('href', '/feed');
  });

  it('erro mostra o texto curto e o destino principal para as Configurações', async () => {
    vi.mocked(releaseEmailChange).mockRejectedValue(new Error('400'));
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
