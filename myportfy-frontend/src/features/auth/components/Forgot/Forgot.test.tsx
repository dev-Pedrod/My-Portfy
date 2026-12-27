import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../../test/render';
import { forgotPassword } from '../../api/auth';
import { Forgot } from '.';

vi.mock('../../api/auth', () => ({
  forgotPassword: vi.fn(),
}));

const forgotMock = vi.mocked(forgotPassword);
const renderWidget = vi.fn(
  (_container: unknown, _options: unknown) => 'widget-1',
);
const resetWidget = vi.fn();

function widgetOptions() {
  return renderWidget.mock.calls.at(-1)![1] as unknown as {
    callback: (token: string) => void;
  };
}

describe('Forgot com desafio anti-robô (#880)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-de-teste');
    window.turnstile = {
      render: renderWidget,
      reset: resetWidget,
      remove: vi.fn(),
    };
  });

  afterEach(() => {
    delete window.turnstile;
    vi.unstubAllEnvs();
  });

  it('o envio só libera com o token e o token acompanha o pedido', async () => {
    forgotMock.mockResolvedValue({} as never);
    renderWithProviders(<Forgot />, '/forgot');

    await userEvent.type(screen.getByLabelText('E-mail'), 'maria@example.com');
    await waitFor(() => expect(renderWidget).toHaveBeenCalled());

    const submit = screen.getByRole('button', { name: 'Enviar' });
    expect(submit).toBeDisabled();
    act(() => widgetOptions().callback('token-da-recuperacao'));
    expect(submit).toBeEnabled();

    await userEvent.click(submit);
    expect(forgotMock).toHaveBeenCalledWith(
      'maria@example.com',
      'token-da-recuperacao',
    );
    expect(await screen.findByText('Verifique seu email')).toBeInTheDocument();
  });

  it('CAPTCHA_INVALID mostra o erro inline e reseta o widget', async () => {
    forgotMock.mockRejectedValue(
      new AxiosError('Forbidden', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 403,
        statusText: 'Forbidden',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {
          code: 'CAPTCHA_INVALID',
          message: 'A confirmação anti-robô falhou. Tente novamente.',
        },
      }),
    );
    renderWithProviders(<Forgot />, '/forgot');

    await userEvent.type(screen.getByLabelText('E-mail'), 'maria@example.com');
    await waitFor(() => expect(renderWidget).toHaveBeenCalled());
    act(() => widgetOptions().callback('token-recusado'));
    await userEvent.click(screen.getByRole('button', { name: 'Enviar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /confirmação anti-robô falhou/i,
    );
    expect(resetWidget).toHaveBeenCalledWith('widget-1');
  });
});
