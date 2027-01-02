import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

/** #1225: abrir a página não consome o token; quem consome é o
 *  clique explícito no botão de confirmação. */
async function confirmar() {
  await userEvent.click(
    screen.getByRole('button', { name: 'Confirmar e-mail' }),
  );
}

describe('ConfirmEmailPage (#1057)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('abrir a página não chama a API: mostra o botão de confirmação (#1225)', () => {
    vi.mocked(confirmAccount).mockResolvedValue(undefined as never);
    renderPage();
    expect(vi.mocked(confirmAccount)).not.toHaveBeenCalled();
    expect(
      screen.getByRole('button', { name: 'Confirmar e-mail' }),
    ).toBeInTheDocument();
  });

  it('token válido mostra o sucesso e o caminho para o feed', async () => {
    vi.mocked(confirmAccount).mockResolvedValue(undefined as never);
    renderPage();
    await confirmar();
    expect(vi.mocked(confirmAccount)).toHaveBeenCalledWith('token-do-link');
    expect(await screen.findByText(/e-mail confirmado/i)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /ir para o feed/i }),
    ).toHaveAttribute('href', '/feed');
  });

  it('token inválido mostra o erro com saída', async () => {
    vi.mocked(confirmAccount).mockRejectedValue(new Error('400'));
    renderPage();
    await confirmar();
    expect(
      await screen.findByText(/este link não vale mais/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /voltar para entrar/i }),
    ).toHaveAttribute('href', '/signin');
  });
});

describe('ConfirmEmailPage — desenho das páginas de retorno (#1101)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sucesso usa o texto de uma linha e a boas-vindas de sucesso', async () => {
    vi.mocked(confirmAccount).mockResolvedValue(undefined as never);
    renderPage();
    await confirmar();
    expect(
      await screen.findByText('Sua conta está pronta para usar.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Tudo certo!')).toBeInTheDocument();
  });

  it('erro usa o texto de uma linha, o destino principal e a boas-vindas de erro', async () => {
    vi.mocked(confirmAccount).mockRejectedValue(new Error('400'));
    renderPage();
    await confirmar();
    expect(
      await screen.findByText('O link expirou ou já foi usado.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Não deu certo')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /ir para o feed/i }),
    ).toHaveAttribute('href', '/feed');
    expect(
      screen.getByRole('link', { name: /voltar para entrar/i }),
    ).toHaveAttribute('href', '/signin');
  });
});
