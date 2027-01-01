import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.setConfig({ testTimeout: 20000 });
import { type AuthState } from '../../store';
import emailArt from '../../../../assets/images/email.svg';
import { ToastProvider } from '../../../../shared/ui/toast';
import { checkUsernameAvailability, createUser } from '../../api/auth';
import { getAuthConfig } from '../../api/config';
import { getExternalProviders } from '../../api/external';
import { renderWithProviders, seedAuth } from '../../../../test/render';
import { Signup } from '.';

vi.mock('../../api/auth', () => ({
  createUser: vi.fn(),
  checkUsernameAvailability: vi.fn(async (username: string) => ({
    username: username.toLowerCase(),
    available: true,
  })),
}));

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

const authConfigMock = vi.mocked(getAuthConfig);
const createUserMock = vi.mocked(createUser);
const availabilityMock = vi.mocked(checkUsernameAvailability);
const providersMock = vi.mocked(getExternalProviders);

function renderSignup() {
  const login = vi.fn(async () => undefined);
  const value: AuthState = {
    user: null,
    authenticated: false,
    loading: false,
    login,
    logout: vi.fn(async () => undefined),
    setUser: vi.fn(),
    restore: vi.fn(),
  };
  const result = renderWithProviders(
    <ToastProvider>
      <>
        {seedAuth(value)}
        <Signup />
      </>
    </ToastProvider>,
    '/signup',
  );
  return { login, ...result };
}

async function fillStep1(name = 'João Pedro') {
  await userEvent.type(screen.getByLabelText(/nome completo/i), name);
}

async function advance() {
  await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
}

async function fillStep2(email = 'joao@example.com', username = 'joao.pedro') {
  await userEvent.type(screen.getByLabelText(/e-mail/i), email);
  await userEvent.type(screen.getByLabelText(/nome de usuário/i), username);
}

async function fillStep3(password = 'Senha@123') {
  await userEvent.type(screen.getByLabelText(/^senha/i), password);
  await userEvent.type(screen.getByLabelText(/confirme a senha/i), password);
}

async function walkToStep3() {
  await fillStep1();
  await advance();
  await fillStep2();
  await advance();
}

describe('Signup em etapas (#586)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    availabilityMock.mockResolvedValue({
      username: 'joao.pedro',
      available: true,
    });
    providersMock.mockResolvedValue([]);
    // Sem site key nestes testes, o ambiente é o de desafio
    // desligado; os testes do desafio ligam a exigência no
    // describe próprio (#880/#905).
    authConfigMock.mockResolvedValue({
      captchaRequired: false,
      captchaTestWidget: false,
    });
  });

  it('começa na etapa 1 com o indicador e o cartão de perfil ao vivo', async () => {
    renderSignup();
    expect(screen.getByText('Etapa 1 de 3')).toBeInTheDocument();
    expect(screen.getByText('Sobre você')).toBeInTheDocument();
    await userEvent.type(
      screen.getByLabelText(/nome completo/i),
      'Maria Clara',
    );
    expect(screen.getByText('Maria Clara')).toBeInTheDocument();
    expect(screen.getByText('Novo por aqui')).toBeInTheDocument();
  });

  it('etapa 1 sem nome não avança e mostra o erro no campo', async () => {
    renderSignup();
    await advance();
    expect(
      await screen.findByText(/informe seu nome completo/i),
    ).toBeInTheDocument();
    expect(screen.getByText('Etapa 1 de 3')).toBeInTheDocument();
  });

  it('gênero Outro expande o texto livre e ele vai no envio', async () => {
    createUserMock.mockResolvedValue({
      status: 201,
      data: { emailConfirmationSent: true },
    } as never);
    renderSignup();
    await fillStep1();
    await userEvent.click(screen.getByRole('radio', { name: 'Outro' }));
    await userEvent.type(
      screen.getByLabelText(/como você se identifica/i),
      'não-binárie',
    );
    await advance();
    await fillStep2();
    await advance();
    await fillStep3();
    await userEvent.click(
      screen.getByRole('button', { name: 'Criar minha conta' }),
    );

    expect(await screen.findByText('Conta criada!')).toBeInTheDocument();
    expect(createUserMock).toHaveBeenCalledWith(
      expect.objectContaining({
        gender: 'OTHER',
        genderDescription: 'não-binárie',
      }),
      undefined,
    );
  });

  it('nascimento segmentado compõe a data e mostra por extenso', async () => {
    renderSignup();
    await fillStep1();
    await userEvent.type(screen.getByLabelText('Dia'), '14');
    await userEvent.type(screen.getByLabelText('Mês'), '03');
    await userEvent.type(screen.getByLabelText('Ano'), '1998');
    expect(
      await screen.findByText(/14 de março de 1998, anotado!/i),
    ).toBeInTheDocument();
    await advance();
    expect(screen.getByText('Etapa 2 de 3')).toBeInTheDocument();
  });

  it('nascimento parcial não avança', async () => {
    renderSignup();
    await fillStep1();
    await userEvent.type(screen.getByLabelText('Dia'), '14');
    await advance();
    expect(
      await screen.findByText(/complete a data de nascimento/i),
    ).toBeInTheDocument();
    expect(screen.getByText('Etapa 1 de 3')).toBeInTheDocument();
  });

  it('etapa 2 valida e-mail e usuário e mostra a prévia do portfólio', async () => {
    renderSignup();
    await fillStep1();
    await advance();
    await fillStep2('nao-e-email', 'qa test!');
    await advance();
    expect(await screen.findByText(/e-mail válido/i)).toBeInTheDocument();
    expect(
      screen.getByText(/somente letras, números e ._- entre as letras/i),
    ).toBeInTheDocument();
    expect(screen.getByText('Etapa 2 de 3')).toBeInTheDocument();
  });

  it('etapa 2 mostra o @ livre e bloqueia com o @ em uso', async () => {
    renderSignup();
    await fillStep1();
    await advance();
    await fillStep2();
    expect(
      await screen.findByText(/@joao.pedro está livre/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/myportfy.app\/p\/joao.pedro/i),
    ).toBeInTheDocument();

    availabilityMock.mockResolvedValue({
      username: 'joao.pedro',
      available: false,
    });
    await userEvent.clear(screen.getByLabelText(/nome de usuário/i));
    await userEvent.type(
      screen.getByLabelText(/nome de usuário/i),
      'joao.pedro',
    );
    expect(await screen.findByText(/já está em uso/i)).toBeInTheDocument();
    await advance();
    expect(screen.getByText('Etapa 2 de 3')).toBeInTheDocument();
  });

  // Fronteira do mínimo de 3 caracteres (#944): nome de 2 caracteres
  // mostra a mensagem nova e não avança; o de 3 avança.
  it('etapa 2 bloqueia username de 2 caracteres e aceita o de 3 (#944)', async () => {
    renderSignup();
    await fillStep1();
    await advance();
    await fillStep2('joao@example.com', 'ab');
    await advance();
    expect(
      await screen.findByText(/entre 3 e 16 caracteres/i),
    ).toBeInTheDocument();
    expect(screen.getByText('Etapa 2 de 3')).toBeInTheDocument();
    expect(availabilityMock).not.toHaveBeenCalledWith('ab');

    await userEvent.type(screen.getByLabelText(/nome de usuário/i), 'c');
    await advance();
    expect(screen.getByText('Etapa 3 de 3')).toBeInTheDocument();
  });

  it('voltar não apaga o que foi digitado', async () => {
    renderSignup();
    await fillStep1('Ana Beatriz');
    await advance();
    await fillStep2();
    await userEvent.click(screen.getByRole('button', { name: 'Voltar' }));
    expect(screen.getByLabelText(/nome completo/i)).toHaveValue('Ana Beatriz');
    await advance();
    expect(screen.getByLabelText(/e-mail/i)).toHaveValue('joao@example.com');
    expect(screen.getByLabelText(/nome de usuário/i)).toHaveValue('joao.pedro');
  });

  it('etapa 3 mostra o resumo, a força e o cadeado fechado com senha forte', async () => {
    renderSignup();
    await walkToStep3();
    expect(screen.getByLabelText('Resumo dos seus dados')).toBeInTheDocument();
    await fillStep3();
    expect(await screen.findByText('Senha forte!')).toBeInTheDocument();
  });

  // Regressão da #55 — coberto por este teste (auditoria #734).
  it('etapa 3 com senhas diferentes não envia ao servidor', async () => {
    renderSignup();
    await walkToStep3();
    await userEvent.type(screen.getByLabelText(/^senha/i), 'Senha@123');
    await userEvent.type(
      screen.getByLabelText(/confirme a senha/i),
      'Senha456',
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Criar minha conta' }),
    );
    expect(
      await screen.findByText(/as senhas devem ser iguais/i),
    ).toBeInTheDocument();
    expect(createUserMock).not.toHaveBeenCalled();
  });

  it('mostra e oculta a senha na etapa 3', async () => {
    renderSignup();
    await walkToStep3();
    const password = screen.getByLabelText(/^senha/i);
    expect(password).toHaveAttribute('type', 'password');
    await userEvent.click(
      screen.getByRole('button', { name: 'Mostrar senha' }),
    );
    expect(password).toHaveAttribute('type', 'text');
  });

  it('cadastro válido mostra a tela de sucesso e entra no feed com e-mail enviado', async () => {
    createUserMock.mockResolvedValue({
      status: 201,
      data: { emailConfirmationSent: true },
    } as never);
    const { login } = renderSignup();
    await walkToStep3();
    await fillStep3();
    await userEvent.click(
      screen.getByRole('button', { name: 'Criar minha conta' }),
    );
    expect(await screen.findByText('Conta criada!')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Começar agora' }),
    );
    expect(login).toHaveBeenCalledWith('joao.pedro', 'Senha@123', '/feed');
  });

  it('sucesso sem abas, com ilustração e o texto de boas-vindas definido (#1054)', async () => {
    createUserMock.mockResolvedValue({
      status: 201,
      data: { emailConfirmationSent: true },
    } as never);
    const { container } = renderSignup();
    // Nas etapas do formulário as abas Entrar/Cadastrar estão lá.
    expect(
      container.querySelector('[aria-label="Entrar ou cadastrar"]'),
    ).not.toBeNull();
    await walkToStep3();
    await fillStep3();
    await userEvent.click(
      screen.getByRole('button', { name: 'Criar minha conta' }),
    );

    expect(await screen.findByText('Conta criada!')).toBeInTheDocument();
    // Texto final definido: primeiro nome, sem marca e sem logo.
    expect(
      screen.getByText('Bem-vindo, João. Sua conta já está pronta para usar.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Bem-vindo ao My-Portfy/),
    ).not.toBeInTheDocument();
    // Na etapa de sucesso as abas somem.
    expect(
      container.querySelector('[aria-label="Entrar ou cadastrar"]'),
    ).toBeNull();
    // Ilustração do envelope acima do título (a mesma das telas
    // de recuperação, via useThemedArt).
    const illustration = container.querySelector('img');
    expect(illustration).not.toBeNull();
    expect(illustration?.getAttribute('src')).toBe(emailArt);
  });

  it('sem e-mail enviado, o sucesso leva ao perfil', async () => {
    createUserMock.mockResolvedValue({
      status: 201,
      data: { emailConfirmationSent: false },
    } as never);
    const { login } = renderSignup();
    await walkToStep3();
    await fillStep3();
    await userEvent.click(
      screen.getByRole('button', { name: 'Criar minha conta' }),
    );
    expect(await screen.findByText('Conta criada!')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Começar agora' }),
    );
    expect(login).toHaveBeenCalledWith('joao.pedro', 'Senha@123', '/profile');
  });

  it('erro 422 do servidor no usuário volta para a etapa 2 com o erro', async () => {
    const headers = new AxiosHeaders();
    createUserMock.mockRejectedValue(
      new AxiosError('erro', '422', undefined, undefined, {
        status: 422,
        statusText: 'Unprocessable Entity',
        headers: {},
        config: { headers },
        data: {
          errors: [
            { fieldName: 'username', message: 'Nome de usuário já existe.' },
          ],
        },
      }),
    );
    renderSignup();
    await walkToStep3();
    await fillStep3();
    await userEvent.click(
      screen.getByRole('button', { name: 'Criar minha conta' }),
    );
    expect(
      await screen.findByText(/nome de usuário já existe/i),
    ).toBeInTheDocument();
    expect(screen.getByText('Etapa 2 de 3')).toBeInTheDocument();
  });

  it('mostra os botões sociais na etapa 1 quando há provedor (#580)', async () => {
    providersMock.mockResolvedValue([{ provider: 'GITHUB' }] as never);
    renderSignup();
    expect(
      await screen.findByRole('link', { name: /continuar com github/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/ou preencha abaixo/i)).toBeInTheDocument();
  });

  it('botões sociais só com ícone, lado a lado, com nome acessível (#1051)', async () => {
    providersMock.mockResolvedValue([
      { provider: 'GOOGLE' },
      { provider: 'GITHUB' },
      { provider: 'LINKEDIN' },
    ] as never);
    renderSignup();

    const links = await screen.findAllByRole('link', {
      name: /continuar com/i,
    });
    expect(links).toHaveLength(3);
    // Lado a lado: os três moram no mesmo contêiner.
    const container = links[0].parentElement;
    expect(links[1].parentElement).toBe(container);
    expect(links[2].parentElement).toBe(container);
    const expected = [
      { name: 'Continuar com Google', provider: 'google' },
      { name: 'Continuar com GitHub', provider: 'github' },
      { name: 'Continuar com LinkedIn', provider: 'linkedin' },
    ];
    links.forEach((link, index) => {
      // Só ícone: sem texto visível; o nome acessível e o title
      // carregam o "Continuar com X".
      expect(link.textContent).toBe('');
      expect(link.querySelector('svg')).not.toBeNull();
      expect(link).toHaveAttribute('title', link.getAttribute('aria-label'));
      expect(link).toHaveAccessibleName(expected[index].name);
      expect(link).toHaveAttribute(
        'href',
        `http://localhost:8080/auth/oauth/${expected[index].provider}/authorize`,
      );
    });
  });

  it('chips de gênero com ícone e seleção refletida no estado e no envio (#1051)', async () => {
    createUserMock.mockResolvedValue({
      status: 201,
      data: { emailConfirmationSent: true },
    } as never);
    renderSignup();

    for (const label of ['Masculino', 'Feminino', 'Outro']) {
      const chip = screen.getByRole('radio', { name: label });
      expect(chip.querySelector('svg')).not.toBeNull();
      expect(chip).toHaveAttribute('aria-checked', 'false');
    }

    await userEvent.click(screen.getByRole('radio', { name: 'Feminino' }));
    expect(screen.getByRole('radio', { name: 'Feminino' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(screen.getByRole('radio', { name: 'Masculino' })).toHaveAttribute(
      'aria-checked',
      'false',
    );

    await fillStep1();
    await advance();
    await fillStep2();
    await advance();
    await fillStep3();
    await userEvent.click(
      screen.getByRole('button', { name: 'Criar minha conta' }),
    );
    expect(await screen.findByText('Conta criada!')).toBeInTheDocument();
    expect(createUserMock).toHaveBeenCalledWith(
      expect.objectContaining({ gender: 'FEMALE' }),
      undefined,
    );
  });

  it('sem provedor habilitado, a etapa 1 não mostra botões sociais', async () => {
    renderSignup();
    await fillStep1();
    expect(
      screen.queryByRole('link', { name: /continuar com/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/ou preencha abaixo/i)).not.toBeInTheDocument();
  });

  describe('desafio anti-robô (#880)', () => {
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

    function widgetOptions() {
      return renderWidget.mock.calls.at(-1)![1] as unknown as {
        callback: (token: string) => void;
      };
    }

    beforeEach(() => {
      authConfigMock.mockResolvedValue({
        captchaRequired: true,
        captchaTestWidget: false,
      });
    });

    afterEach(() => {
      delete window.turnstile;
      vi.unstubAllEnvs();
      renderWidget.mockClear();
      resetWidget.mockClear();
    });

    it('etapa final só cria a conta com o token do widget, que acompanha o envio', async () => {
      vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-de-teste');
      installFakeTurnstile();
      createUserMock.mockResolvedValue({
        status: 201,
        data: { emailConfirmationSent: true },
      } as never);
      renderSignup();
      await walkToStep3();
      await fillStep3();

      await waitFor(() => expect(renderWidget).toHaveBeenCalled());
      const submit = screen.getByRole('button', {
        name: 'Criar minha conta',
      });
      expect(submit).toBeDisabled();

      act(() => widgetOptions().callback('token-do-cadastro'));
      expect(submit).toBeEnabled();
      await userEvent.click(submit);

      expect(await screen.findByText('Conta criada!')).toBeInTheDocument();
      expect(createUserMock).toHaveBeenCalledWith(
        expect.objectContaining({ username: 'joao.pedro' }),
        'token-do-cadastro',
      );
    });

    it('servidor sem exigência: a site key presente não mostra widget nem trava a criação (#905)', async () => {
      authConfigMock.mockResolvedValue({
        captchaRequired: false,
        captchaTestWidget: false,
      });
      vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-de-teste');
      installFakeTurnstile();
      createUserMock.mockResolvedValue({
        status: 201,
        data: { emailConfirmationSent: true },
      } as never);
      renderSignup();
      await walkToStep3();
      await fillStep3();

      const submit = screen.getByRole('button', {
        name: 'Criar minha conta',
      });
      await waitFor(() => expect(submit).toBeEnabled());
      expect(renderWidget).not.toHaveBeenCalled();

      await userEvent.click(submit);
      expect(await screen.findByText('Conta criada!')).toBeInTheDocument();
      expect(createUserMock).toHaveBeenCalledWith(
        expect.objectContaining({ username: 'joao.pedro' }),
        undefined,
      );
    });

    it('servidor exige sem site key: etapa final mostra o erro de configuração e trava a criação (#905)', async () => {
      authConfigMock.mockResolvedValue({
        captchaRequired: true,
        captchaTestWidget: false,
      });
      createUserMock.mockResolvedValue({
        status: 201,
        data: { emailConfirmationSent: true },
      } as never);
      renderSignup();
      await walkToStep3();
      await fillStep3();

      expect(
        await screen.findByText(/proteção anti-robô está ativa no servidor/i),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Criar minha conta' }),
      ).toBeDisabled();
      expect(createUserMock).not.toHaveBeenCalled();
    });

    it('consulta da configuração em erro persistente: etapa final mostra o erro de carregamento e trava a criação (#961)', async () => {
      authConfigMock.mockRejectedValue(new Error('Network Error'));
      createUserMock.mockResolvedValue({
        status: 201,
        data: { emailConfirmationSent: true },
      } as never);
      renderSignup();
      await walkToStep3();
      await fillStep3();

      expect(
        await screen.findByText(/não foi possível carregar a configuração/i),
      ).toBeInTheDocument();
      expect(
        screen.queryByText(/está ativa no servidor/i),
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Criar minha conta' }),
      ).toBeDisabled();
      expect(createUserMock).not.toHaveBeenCalled();
    });

    it('CAPTCHA_INVALID mostra o erro inline na etapa final e reseta o widget', async () => {
      vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-de-teste');
      installFakeTurnstile();
      createUserMock.mockRejectedValue(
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
      renderSignup();
      await walkToStep3();
      await fillStep3();
      await waitFor(() => expect(renderWidget).toHaveBeenCalled());
      act(() => widgetOptions().callback('token-recusado'));
      await userEvent.click(
        screen.getByRole('button', { name: 'Criar minha conta' }),
      );

      expect(await screen.findByRole('alert')).toHaveTextContent(
        /confirmação anti-robô falhou/i,
      );
      expect(resetWidget).toHaveBeenCalledWith('widget-1');
      expect(screen.queryByText('Conta criada!')).not.toBeInTheDocument();
    });
  });
});
