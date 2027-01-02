import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../../test/render';
import { reactivateUser, requestReactivation } from '../../api/auth';
import { Reactivate } from '.';
import { ReactivateConfirmPage } from '../../pages/ReactivateConfirmPage';

vi.mock('../../api/auth', () => ({
  requestReactivation: vi.fn(),
  reactivateUser: vi.fn(),
}));

const requestMock = vi.mocked(requestReactivation);
const reactivateMock = vi.mocked(reactivateUser);

describe('Reactivate (#763)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('envia o pedido e mostra a mensagem generica', async () => {
    requestMock.mockResolvedValue({} as never);
    renderWithProviders(<Reactivate />);

    await userEvent.type(screen.getByLabelText('E-mail'), 'conta@example.com');
    await userEvent.click(
      screen.getByRole('button', { name: 'Enviar link de reativação' }),
    );

    expect(requestMock).toHaveBeenCalledWith('conta@example.com');
    expect(
      await screen.findByText('Verifique seu email', {}, { timeout: 10000 }),
    ).toBeTruthy();
    expect(
      screen.getByText(/Se houver uma conta excluída com esse e-mail/),
    ).toBeTruthy();
  });
});

describe('ReactivateConfirmPage (#763)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('token valido mostra o sucesso e o atalho para entrar', async () => {
    reactivateMock.mockResolvedValue({} as never);
    renderWithProviders(
      <ReactivateConfirmPage />,
      '/reativar-conta/confirmar?token=abc',
    );

    // #1225: abrir a página não consome o token; o clique, sim.
    expect(reactivateMock).not.toHaveBeenCalled();
    await userEvent.click(
      screen.getByRole('button', { name: 'Reativar minha conta' }),
    );

    expect(
      await screen.findByText(
        'Sua conta foi reativada!',
        {},
        { timeout: 10000 },
      ),
    ).toBeTruthy();
    expect(reactivateMock).toHaveBeenCalledWith('abc');
    expect(screen.getByRole('link', { name: 'Entrar agora' })).toBeTruthy();
  });

  it('token invalido mostra o erro e o caminho para pedir outro', async () => {
    reactivateMock.mockRejectedValue(new Error('expired'));
    renderWithProviders(
      <ReactivateConfirmPage />,
      '/reativar-conta/confirmar?token=abc',
    );

    await userEvent.click(
      screen.getByRole('button', { name: 'Reativar minha conta' }),
    );

    expect(
      await screen.findByText(
        'Este link não vale mais',
        {},
        { timeout: 10000 },
      ),
    ).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Pedir um link novo' }),
    ).toBeTruthy();
  });

  it('sem token nem chama a API', async () => {
    renderWithProviders(<ReactivateConfirmPage />, '/reativar-conta/confirmar');

    expect(
      await screen.findByText(
        'Este link não vale mais',
        {},
        { timeout: 10000 },
      ),
    ).toBeTruthy();
    expect(reactivateMock).not.toHaveBeenCalled();
  });
});
