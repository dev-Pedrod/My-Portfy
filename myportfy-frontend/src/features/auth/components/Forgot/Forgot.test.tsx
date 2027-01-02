import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../../test/render';
import { forgotPassword } from '../../api/auth';
import { getAuthConfig } from '../../api/config';
import { Forgot } from '.';

vi.mock('../../api/auth', () => ({
  forgotPassword: vi.fn(),
}));

vi.mock('../../api/config', () => ({
  getAuthConfig: vi.fn(async () => ({
    captchaRequired: true,
    captchaTestWidget: false,
  })),
}));

const forgotMock = vi.mocked(forgotPassword);
const authConfigMock = vi.mocked(getAuthConfig);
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
    authConfigMock.mockResolvedValue({
      captchaRequired: true,
      captchaTestWidget: false,
    });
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

describe('Forgot com a fonte única do desafio (#905)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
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

  it('servidor sem exigência: a site key presente não trava o envio nem pede token', async () => {
    authConfigMock.mockResolvedValue({
      captchaRequired: false,
      captchaTestWidget: false,
    });
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-de-teste');
    forgotMock.mockResolvedValue({} as never);
    renderWithProviders(<Forgot />, '/forgot');

    await userEvent.type(screen.getByLabelText('E-mail'), 'maria@example.com');

    const submit = screen.getByRole('button', { name: 'Enviar' });
    await waitFor(() => expect(submit).toBeEnabled());

    await userEvent.click(submit);
    expect(forgotMock).toHaveBeenCalledWith('maria@example.com', undefined);
    expect(await screen.findByText('Verifique seu email')).toBeInTheDocument();
  });

  it('servidor exige sem site key: erro de configuração visível e envio travado', async () => {
    authConfigMock.mockResolvedValue({
      captchaRequired: true,
      captchaTestWidget: false,
    });
    forgotMock.mockResolvedValue({} as never);
    renderWithProviders(<Forgot />, '/forgot');

    expect(
      await screen.findByText(/proteção anti-robô está ativa no servidor/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Enviar' })).toBeDisabled();
    expect(renderWidget).not.toHaveBeenCalled();
    expect(forgotMock).not.toHaveBeenCalled();
  });
});

describe('Forgot com a consulta da configuração falhando (#961)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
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

  it('erro persistente: erro de carregamento visível, envio travado e nada é enviado', async () => {
    authConfigMock.mockRejectedValue(new Error('Network Error'));
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-de-teste');
    forgotMock.mockResolvedValue({} as never);
    renderWithProviders(<Forgot />, '/forgot');

    await userEvent.type(screen.getByLabelText('E-mail'), 'maria@example.com');

    expect(
      await screen.findByText(/não foi possível carregar a configuração/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/está ativa no servidor/i),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Enviar' })).toBeDisabled();
    expect(forgotMock).not.toHaveBeenCalled();
  });

  it('quando a consulta volta, tentar de novo recupera o widget e o envio', async () => {
    authConfigMock.mockRejectedValue(new Error('Network Error'));
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-de-teste');
    forgotMock.mockResolvedValue({} as never);
    renderWithProviders(<Forgot />, '/forgot');

    await userEvent.type(screen.getByLabelText('E-mail'), 'maria@example.com');
    expect(
      await screen.findByText(/não foi possível carregar a configuração/i),
    ).toBeInTheDocument();

    authConfigMock.mockResolvedValue({
      captchaRequired: true,
      captchaTestWidget: false,
    });
    await userEvent.click(
      screen.getByRole('button', { name: 'Tentar novamente' }),
    );

    await waitFor(() => expect(renderWidget).toHaveBeenCalled());
    expect(
      screen.queryByText(/não foi possível carregar a configuração/i),
    ).not.toBeInTheDocument();

    const submit = screen.getByRole('button', { name: 'Enviar' });
    expect(submit).toBeDisabled();
    act(() => widgetOptions().callback('token-da-recuperacao'));
    expect(submit).toBeEnabled();

    await userEvent.click(submit);
    expect(forgotMock).toHaveBeenCalledWith(
      'maria@example.com',
      'token-da-recuperacao',
    );
  });
});
