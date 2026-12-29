import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { useSearchParams } from 'react-router-dom';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../../test/render';
import type { User } from '../../../../shared/types/user';
import { cancelEmailChange, requestEmailChange } from '../../api/user';
import { EmailChangeSection } from '.';

vi.mock('../../api/user', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../api/user')>();
  return {
    ...original,
    requestEmailChange: vi.fn(),
    cancelEmailChange: vi.fn(),
  };
});

const confirmedUser = {
  username: 'maria',
  fullName: 'Maria Silva',
  email: 'maria@example.com',
  emailConfirmed: true,
} as User;

describe('EmailChangeSection (#1057)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('mostra o estado do e-mail atual e abre o formulário de troca', async () => {
    renderWithProviders(<EmailChangeSection account={confirmedUser} />);
    expect(screen.getByText(/seu e-mail está confirmado/i)).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: /trocar e-mail/i }),
    );
    expect(screen.getByLabelText(/novo e-mail/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Senha atual')).toBeInTheDocument();
  });

  it('enviar a troca mostra para onde o link de liberação foi', async () => {
    vi.mocked(requestEmailChange).mockResolvedValue({
      pendingEmail: 'nova@example.com',
      step: 'AWAITING_RELEASE',
      destinationEmail: 'ma***@example.com',
    });
    renderWithProviders(<EmailChangeSection account={confirmedUser} />);
    await userEvent.click(
      screen.getByRole('button', { name: /trocar e-mail/i }),
    );
    await userEvent.type(
      screen.getByLabelText(/novo e-mail/i),
      'nova@example.com',
    );
    await userEvent.type(screen.getByLabelText('Senha atual'), 'Senha@123');
    await userEvent.click(
      screen.getByRole('button', { name: /enviar link da troca/i }),
    );
    expect(vi.mocked(requestEmailChange)).toHaveBeenCalledWith({
      newEmail: 'nova@example.com',
      currentPassword: 'Senha@123',
    });
    expect(
      await screen.findByText(/link de liberação para ma\*\*\*@example\.com/i),
    ).toBeInTheDocument();
  });

  it('erro ao abrir a troca aparece no formulário', async () => {
    vi.mocked(requestEmailChange).mockRejectedValue(
      new AxiosError('Conflict', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 409,
        statusText: 'Conflict',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { code: 'EMAIL_TAKEN', message: 'Este e-mail já está em uso.' },
      }),
    );
    renderWithProviders(<EmailChangeSection account={confirmedUser} />);
    await userEvent.click(
      screen.getByRole('button', { name: /trocar e-mail/i }),
    );
    await userEvent.type(
      screen.getByLabelText(/novo e-mail/i),
      'ocupado@example.com',
    );
    await userEvent.type(screen.getByLabelText('Senha atual'), 'Senha@123');
    await userEvent.click(
      screen.getByRole('button', { name: /enviar link da troca/i }),
    );
    expect(
      await screen.findByText(/este e-mail já está em uso/i),
    ).toBeInTheDocument();
  });

  it('senha atual errada (422) mostra o erro no formulário e a sessão fica (#1072)', async () => {
    vi.mocked(requestEmailChange).mockRejectedValue(
      new AxiosError(
        'Unprocessable Entity',
        'ERR_BAD_REQUEST',
        undefined,
        undefined,
        {
          status: 422,
          statusText: 'Unprocessable Entity',
          headers: {},
          config: { headers: new AxiosHeaders() },
          data: {
            code: 'INVALID_CURRENT_PASSWORD',
            message: 'A senha atual está incorreta.',
          },
        },
      ),
    );
    renderWithProviders(<EmailChangeSection account={confirmedUser} />);
    await userEvent.click(
      screen.getByRole('button', { name: /trocar e-mail/i }),
    );
    await userEvent.type(
      screen.getByLabelText(/novo e-mail/i),
      'nova@example.com',
    );
    await userEvent.type(screen.getByLabelText('Senha atual'), 'Errada@123');
    await userEvent.click(
      screen.getByRole('button', { name: /enviar link da troca/i }),
    );
    expect(
      await screen.findByText(/a senha atual está incorreta/i),
    ).toBeInTheDocument();
    // Sem ida ao login nem repetição do envio: o formulário segue
    // aberto, na mesma tela, com os campos preenchidos.
    expect(vi.mocked(requestEmailChange)).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText(/novo e-mail/i)).toHaveValue(
      'nova@example.com',
    );
    expect(
      screen.getByRole('button', { name: /enviar link da troca/i }),
    ).toBeInTheDocument();
  });

  it('e-mail inválido não chama a API e mostra o erro no formulário (#1072)', async () => {
    renderWithProviders(<EmailChangeSection account={confirmedUser} />);
    await userEvent.click(
      screen.getByRole('button', { name: /trocar e-mail/i }),
    );
    await userEvent.type(
      screen.getByLabelText(/novo e-mail/i),
      'sem-arroba.example.com',
    );
    await userEvent.type(screen.getByLabelText('Senha atual'), 'Senha@123');
    await userEvent.click(
      screen.getByRole('button', { name: /enviar link da troca/i }),
    );
    expect(
      await screen.findByText('Informe um e-mail válido.'),
    ).toBeInTheDocument();
    expect(vi.mocked(requestEmailChange)).not.toHaveBeenCalled();
  });

  it('campos vazios não chamam a API (#1072)', async () => {
    renderWithProviders(<EmailChangeSection account={confirmedUser} />);
    await userEvent.click(
      screen.getByRole('button', { name: /trocar e-mail/i }),
    );
    await userEvent.click(
      screen.getByRole('button', { name: /enviar link da troca/i }),
    );
    expect(await screen.findByText('Informe seu e-mail.')).toBeInTheDocument();
    expect(vi.mocked(requestEmailChange)).not.toHaveBeenCalled();

    await userEvent.type(
      screen.getByLabelText(/novo e-mail/i),
      'nova@example.com',
    );
    await userEvent.click(
      screen.getByRole('button', { name: /enviar link da troca/i }),
    );
    expect(
      await screen.findByText('Informe sua senha atual.'),
    ).toBeInTheDocument();
    expect(vi.mocked(requestEmailChange)).not.toHaveBeenCalled();
  });

  it('troca pendente mostra o estado e permite cancelar', async () => {
    vi.mocked(cancelEmailChange).mockResolvedValue(undefined);
    renderWithProviders(
      <EmailChangeSection
        account={{
          ...confirmedUser,
          pendingEmail: 'nova@example.com',
          emailChangeStep: 'AWAITING_RELEASE',
        }}
      />,
    );
    expect(screen.getByText('nova@example.com')).toBeInTheDocument();
    expect(screen.getByText(/link de liberação/i)).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: /cancelar troca de e-mail/i }),
    );
    expect(vi.mocked(cancelEmailChange)).toHaveBeenCalled();
  });

  it('sem confirmação, a etapa é a confirmação no e-mail novo', () => {
    renderWithProviders(
      <EmailChangeSection
        account={{
          ...confirmedUser,
          emailConfirmed: false,
          pendingEmail: 'nova@example.com',
          emailChangeStep: 'AWAITING_CONFIRMATION',
        }}
      />,
    );
    expect(
      screen.getByText(/link de confirmação ao e-mail novo/i),
    ).toBeInTheDocument();
  });
});

describe('EmailChangeSection: intenção do aviso (#1071)', () => {
  const scrolledElements: HTMLElement[] = [];
  const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;

  beforeEach(() => {
    scrolledElements.length = 0;
    HTMLElement.prototype.scrollIntoView = function (this: HTMLElement) {
      scrolledElements.push(this);
    };
  });

  afterAll(() => {
    HTMLElement.prototype.scrollIntoView = originalScrollIntoView;
  });

  const SearchProbe = () => {
    const [params] = useSearchParams();
    return <output data-testid="search-probe">{params.toString()}</output>;
  };

  it('com ?abrir=troca-email, abre o formulário, rola até a seção e limpa o marcador', async () => {
    renderWithProviders(
      <>
        <EmailChangeSection account={confirmedUser} />
        <SearchProbe />
      </>,
      '/u/maria?aba=configuracoes&abrir=troca-email',
    );

    // O formulário já nasce aberto, sem clique no botão da seção.
    expect(screen.getByLabelText(/novo e-mail/i)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /^trocar e-mail$/i }),
    ).not.toBeInTheDocument();

    // O marcador é consumido e limpo; a aba permanece na URL.
    await vi.waitFor(() =>
      expect(screen.getByTestId('search-probe')).toHaveTextContent(
        'aba=configuracoes',
      ),
    );
    expect(screen.getByTestId('search-probe')).not.toHaveTextContent('abrir');

    // A rolagem é chamada sobre o cartão da seção.
    await vi.waitFor(() => expect(scrolledElements).toHaveLength(1));
    expect(
      scrolledElements[0].contains(
        screen.getByRole('heading', { name: 'E-mail' }),
      ),
    ).toBe(true);
  });

  it('sem o marcador, a seção nasce fechada e nenhuma rolagem é forçada', async () => {
    renderWithProviders(
      <EmailChangeSection account={confirmedUser} />,
      '/u/maria?aba=configuracoes',
    );
    expect(
      screen.getByRole('button', { name: /trocar e-mail/i }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText(/novo e-mail/i)).not.toBeInTheDocument();

    // Janela para um efeito indevido disparar: nada rola.
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(scrolledElements).toHaveLength(0);
  });
});
