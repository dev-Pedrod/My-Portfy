import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.setConfig({ testTimeout: 20000 });
import { type AuthState } from '../../store';
import { renderWithProviders, seedAuth } from '../../../../test/render';
import { getAuthConfig } from '../../api/config';
import { getExternalProviders } from '../../api/external';
import { Login } from '.';

vi.mock('../../api/external', () => ({
  getExternalProviders: vi.fn(async () => []),
  externalAuthorizeUrl: (provider: string) =>
    `http://localhost:8080/auth/oauth/${provider.toLowerCase()}/authorize`,
}));

vi.mock('../../api/config', () => ({
  getAuthConfig: vi.fn(async () => ({
    captchaRequired: true,
    captchaTestWidget: false,
  })),
}));

const providersMock = vi.mocked(getExternalProviders);
const authConfigMock = vi.mocked(getAuthConfig);

function renderLogin(login: AuthState['login'], path = '/signin') {
  const value: AuthState = {
    user: null,
    authenticated: false,
    loading: false,
    login,
    logout: vi.fn(async () => undefined),
    setUser: vi.fn(),
    restore: vi.fn(),
  };
  return renderWithProviders(
    <>
      {seedAuth(value)}
      <Login />
    </>,
    path,
  );
}

describe('Login', () => {
  it('valida campos vazios sem chamar a autenticação', async () => {
    const login = vi.fn(async () => undefined);
    renderLogin(login);

    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(
      screen.getByText(/informe seu nome de usuário ou e-mail e sua senha/i),
    ).toBeInTheDocument();
    expect(login).not.toHaveBeenCalled();
  });

  it('autentica com usuário e senha informados', async () => {
    const login = vi.fn(async () => undefined);
    renderLogin(login);

    await userEvent.type(screen.getByLabelText(/nome de usuário/i), 'joao');
    await userEvent.type(screen.getByLabelText(/^senha$/i), 'Senha123');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(login).toHaveBeenCalledWith('joao', 'Senha123', '/feed', undefined);
  });

  it('autentica com e-mail e senha informados', async () => {
    const login = vi.fn(async () => undefined);
    renderLogin(login);

    const identifier = screen.getByLabelText(/nome de usuário ou e-mail/i);
    expect(identifier).toHaveAttribute(
      'placeholder',
      'Nome de usuário ou e-mail',
    );
    expect(identifier).toHaveAttribute('autocomplete', 'username');

    await userEvent.type(identifier, 'joao@example.com');
    await userEvent.type(screen.getByLabelText(/^senha$/i), 'Senha123');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(login).toHaveBeenCalledWith(
      'joao@example.com',
      'Senha123',
      '/feed',
      undefined,
    );
  });

  it('mostra erro amigável quando as credenciais são inválidas', async () => {
    const login = vi.fn(async () => {
      throw new AxiosError(
        'Unauthorized',
        'ERR_BAD_REQUEST',
        undefined,
        undefined,
        {
          status: 401,
          statusText: 'Unauthorized',
          headers: {},
          config: { headers: new AxiosHeaders() },
          data: {},
        },
      );
    });
    renderLogin(login);

    await userEvent.type(screen.getByLabelText(/nome de usuário/i), 'joao');
    await userEvent.type(screen.getByLabelText(/^senha$/i), 'errada');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(
      await screen.findByText(/usuário ou senha incorretos/i),
    ).toBeInTheDocument();
  });

  it('exibe a mensagem de erro vinda da API no 401', async () => {
    const login = vi.fn(async () => {
      throw new AxiosError(
        'Unauthorized',
        'ERR_BAD_REQUEST',
        undefined,
        undefined,
        {
          status: 401,
          statusText: 'Unauthorized',
          headers: {},
          config: { headers: new AxiosHeaders() },
          data: { message: 'Usuário ou senha incorretos.' },
        },
      );
    });
    renderLogin(login);

    await userEvent.type(screen.getByLabelText(/nome de usuário/i), 'ninguem');
    await userEvent.type(screen.getByLabelText(/^senha$/i), 'errada');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(
      await screen.findByText('Usuário ou senha incorretos.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/houve um problema ao fazer login/i),
    ).not.toBeInTheDocument();
  });

  it('mostra o aviso de redirecionamento vindo da rota protegida', () => {
    const value: AuthState = {
      user: null,
      authenticated: false,
      loading: false,
      login: vi.fn(async () => undefined),
      logout: vi.fn(async () => undefined),
      setUser: vi.fn(),
      restore: vi.fn(),
    };
    renderWithProviders(
      <>
        {seedAuth(value)}
        <Login />
      </>,
      {
        pathname: '/signin',
        state: {
          from: '/feed',
          message: 'Faça login para acessar a comunidade.',
        },
      } as never,
    );

    expect(
      screen.getByText('Faça login para acessar a comunidade.'),
    ).toBeInTheDocument();
  });

  it('mostra botão do provedor habilitado e o aviso de conflito do login social', async () => {
    providersMock.mockResolvedValue([{ provider: 'GOOGLE' }]);
    renderLogin(
      vi.fn(async () => undefined),
      '/signin?external=conflict',
    );

    const providerButton = await screen.findByRole('link', {
      name: /continuar com google/i,
    });
    expect(providerButton).toHaveAttribute(
      'href',
      'http://localhost:8080/auth/oauth/google/authorize',
    );
    expect(
      screen.getByText(/já existe uma conta com o e-mail desse provedor/i),
    ).toBeInTheDocument();
  });

  it('botão do provedor é só ícone, com nome acessível (#1051)', async () => {
    providersMock.mockResolvedValue([
      { provider: 'GOOGLE' },
      { provider: 'GITHUB' },
      { provider: 'LINKEDIN' },
    ]);
    renderLogin(vi.fn(async () => undefined));

    const links = await screen.findAllByRole('link', {
      name: /continuar com/i,
    });
    expect(links).toHaveLength(3);
    // Lado a lado: os três moram no mesmo contêiner.
    const container = links[0].parentElement;
    expect(links[1].parentElement).toBe(container);
    expect(links[2].parentElement).toBe(container);
    const expectedNames = [
      'Continuar com Google',
      'Continuar com GitHub',
      'Continuar com LinkedIn',
    ];
    links.forEach((link, index) => {
      expect(link.textContent).toBe('');
      expect(link.querySelector('svg')).not.toBeNull();
      expect(link).toHaveAttribute('title', link.getAttribute('aria-label'));
      expect(link).toHaveAccessibleName(expectedNames[index]);
    });
  });

  it('sem provedor habilitado, não mostra botões sociais', async () => {
    providersMock.mockResolvedValue([]);
    renderLogin(vi.fn(async () => undefined));

    expect(
      await screen.findByRole('button', { name: 'Entrar' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/ou continue com/i)).not.toBeInTheDocument();
  });

  it('sociais no topo, com o divisor depois dos botões (#594)', async () => {
    providersMock.mockResolvedValue([{ provider: 'GOOGLE' }]);
    renderLogin(vi.fn(async () => undefined));

    const providerButton = await screen.findByRole('link', {
      name: /continuar com google/i,
    });
    const divider = screen.getByText('ou com seu usuário e senha');
    // O divisor separa os sociais dos campos de usuário e senha:
    // vem depois dos botões e antes do campo de usuário.
    const usernameField = screen.getByLabelText(/nome de usuário ou e-mail/i);
    expect(
      providerButton.compareDocumentPosition(divider) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      divider.compareDocumentPosition(usernameField) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  describe('desafio anti-robô progressivo (#880)', () => {
    const renderWidget = vi.fn(
      (_container: unknown, _options: unknown) => 'widget-1',
    );
    const resetWidget = vi.fn();

    function installFakeTurnstile() {
      window.turnstile = {
        render: renderWidget,
        reset: resetWidget,
        remove: vi.fn(),
      };
    }

    function captchaError(code: string, message: string) {
      return new AxiosError(
        'Forbidden',
        'ERR_BAD_REQUEST',
        undefined,
        undefined,
        {
          status: 403,
          statusText: 'Forbidden',
          headers: {},
          config: { headers: new AxiosHeaders() },
          data: { code, message },
        },
      );
    }

    function widgetOptions() {
      return renderWidget.mock.calls.at(-1)![1] as unknown as {
        callback: (token: string) => void;
      };
    }

    afterEach(() => {
      delete window.turnstile;
      vi.unstubAllEnvs();
      renderWidget.mockClear();
      resetWidget.mockClear();
    });

    it('após CAPTCHA_REQUIRED, o widget aparece e a nova tentativa leva o token', async () => {
      vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-de-teste');
      installFakeTurnstile();
      let attempts = 0;
      const login = vi.fn(async () => {
        attempts += 1;
        if (attempts === 1) {
          throw captchaError(
            'CAPTCHA_REQUIRED',
            'Confirme que você não é um robô para continuar.',
          );
        }
      });
      renderLogin(login);

      await userEvent.type(screen.getByLabelText(/nome de usuário/i), 'joao');
      await userEvent.type(screen.getByLabelText(/^senha$/i), 'Senha123');
      await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));

      expect(
        await screen.findByText(
          'Confirme que você não é um robô para continuar.',
        ),
      ).toBeInTheDocument();
      await waitFor(() => expect(renderWidget).toHaveBeenCalled());

      // Sem o token do widget, o envio fica travado.
      const submit = screen.getByRole('button', { name: 'Entrar' });
      expect(submit).toBeDisabled();
      act(() => widgetOptions().callback('token-do-desafio'));
      expect(submit).toBeEnabled();

      await userEvent.click(submit);
      expect(login).toHaveBeenCalledTimes(2);
      expect(login).toHaveBeenLastCalledWith(
        'joao',
        'Senha123',
        '/feed',
        'token-do-desafio',
      );
    });

    it('servidor exige sem site key: CAPTCHA_REQUIRED mostra o erro de configuração, sem widget (#905)', async () => {
      authConfigMock.mockResolvedValue({
        captchaRequired: true,
        captchaTestWidget: false,
      });
      const login = vi.fn(async () => {
        throw captchaError(
          'CAPTCHA_REQUIRED',
          'Confirme que você não é um robô para continuar.',
        );
      });
      renderLogin(login);

      await userEvent.type(screen.getByLabelText(/nome de usuário/i), 'joao');
      await userEvent.type(screen.getByLabelText(/^senha$/i), 'Senha123');
      await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));

      expect(
        await screen.findByText(/proteção anti-robô está ativa no servidor/i),
      ).toBeInTheDocument();
      expect(renderWidget).not.toHaveBeenCalled();
      expect(screen.getByRole('button', { name: 'Entrar' })).toBeDisabled();
      expect(login).toHaveBeenCalledTimes(1);
    });

    it('consulta da configuração em erro: CAPTCHA_REQUIRED mostra o erro de carregamento e trava o envio, sem laço (#961)', async () => {
      authConfigMock.mockRejectedValue(new Error('Network Error'));
      const login = vi.fn(async () => {
        throw captchaError(
          'CAPTCHA_REQUIRED',
          'Confirme que você não é um robô para continuar.',
        );
      });
      renderLogin(login);

      await userEvent.type(screen.getByLabelText(/nome de usuário/i), 'joao');
      await userEvent.type(screen.getByLabelText(/^senha$/i), 'Senha123');
      await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));

      expect(
        await screen.findByText(/não foi possível carregar a configuração/i),
      ).toBeInTheDocument();
      expect(
        screen.queryByText(/está ativa no servidor, mas não foi configurada/i),
      ).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Entrar' })).toBeDisabled();
      expect(renderWidget).not.toHaveBeenCalled();
      expect(login).toHaveBeenCalledTimes(1);

      authConfigMock.mockResolvedValue({
        captchaRequired: true,
        captchaTestWidget: false,
      });
    });

    it('CAPTCHA_INVALID mantém o widget, reseta para um token novo e mostra o erro', async () => {
      vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-de-teste');
      installFakeTurnstile();
      let attempts = 0;
      const login = vi.fn(async () => {
        attempts += 1;
        if (attempts === 1) {
          throw captchaError(
            'CAPTCHA_REQUIRED',
            'Confirme que você não é um robô para continuar.',
          );
        }
        if (attempts === 2) {
          throw captchaError(
            'CAPTCHA_INVALID',
            'A confirmação anti-robô falhou. Tente novamente.',
          );
        }
      });
      renderLogin(login);

      await userEvent.type(screen.getByLabelText(/nome de usuário/i), 'joao');
      await userEvent.type(screen.getByLabelText(/^senha$/i), 'Senha123');
      await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
      await waitFor(() => expect(renderWidget).toHaveBeenCalled());
      act(() => widgetOptions().callback('token-expirado'));
      await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        /confirmação anti-robô falhou/i,
      );
      expect(resetWidget).toHaveBeenCalledWith('widget-1');
    });
  });

  it('erro de credencial aparece como alerta na caixinha (#594)', async () => {
    const login = vi.fn(async () => {
      throw new AxiosError(
        'Unauthorized',
        'ERR_BAD_REQUEST',
        undefined,
        undefined,
        {
          status: 401,
          statusText: 'Unauthorized',
          headers: {},
          config: { headers: new AxiosHeaders() },
          data: { message: 'Usuário ou senha incorretos.' },
        },
      );
    });
    renderLogin(login);

    await userEvent.type(screen.getByLabelText(/nome de usuário/i), 'alguem');
    await userEvent.type(screen.getByLabelText(/^senha$/i), 'errada');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /usuário ou senha incorretos/i,
    );
  });
});
