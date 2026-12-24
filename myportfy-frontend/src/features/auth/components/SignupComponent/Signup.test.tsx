import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.setConfig({ testTimeout: 20000 });
import { type AuthState } from '../../store';
import { ToastProvider } from '../../../../shared/ui/toast';
import { checkUsernameAvailability, createUser } from '../../api/auth';
import { getExternalProviders } from '../../api/external';
import { renderWithProviders, seedAuth } from '../../../../test/render';
import { todayISODate } from '../../../../shared/lib/validation';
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

async function fillValidForm() {
  await userEvent.type(screen.getByLabelText(/^e-mail/i), 'joao@example.com');
  await userEvent.type(screen.getByLabelText(/^nome\*/i), 'João Pedro');
  await userEvent.type(screen.getByLabelText(/nome de usuário/i), 'joao.pedro');
  await userEvent.type(screen.getByLabelText(/^senha/i), 'Senha@123');
  await userEvent.type(screen.getByLabelText(/confirme a senha/i), 'Senha@123');
}

describe('Signup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('valida username inválido e senhas diferentes sem enviar ao servidor', async () => {
    renderSignup();
    await userEvent.type(screen.getByLabelText(/^e-mail/i), 'joao@example.com');
    await userEvent.type(screen.getByLabelText(/^nome\*/i), 'João Pedro');
    await userEvent.type(screen.getByLabelText(/nome de usuário/i), 'qa test!');
    await userEvent.type(screen.getByLabelText(/^senha/i), 'Senha@123');
    await userEvent.type(
      screen.getByLabelText(/confirme a senha/i),
      'Senha456',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar' }));

    expect(
      await screen.findByText(/somente letras, números e ._- entre as letras/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/as senhas devem ser iguais/i)).toBeInTheDocument();
    expect(createUserMock).not.toHaveBeenCalled();
  });

  it('valida e-mail, nome e regras da senha no client-side', async () => {
    renderSignup();
    await userEvent.type(screen.getByLabelText(/^e-mail/i), 'nao-e-email');
    await userEvent.type(screen.getByLabelText(/^senha/i), 'fraca');
    await userEvent.type(screen.getByLabelText(/confirme a senha/i), 'fraca');
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar' }));

    expect(await screen.findByText(/e-mail válido/i)).toBeInTheDocument();
    expect(screen.getByText(/informe seu nome completo/i)).toBeInTheDocument();
    expect(screen.getByText(/informe um nome de usuário/i)).toBeInTheDocument();
    expect(screen.getByText(/entre 8 e 32 caracteres/i)).toBeInTheDocument();
    expect(createUserMock).not.toHaveBeenCalled();
  });

  it('limita a data de nascimento a hoje e rejeita data futura', async () => {
    renderSignup();
    const birthDate = screen.getByLabelText(/data de nascimento/i);
    expect(birthDate).toHaveAttribute('max', todayISODate());

    await fillValidForm();
    fireEvent.change(birthDate, { target: { value: '2099-01-01' } });
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar' }));

    expect(
      await screen.findByText(/não pode ser no futuro/i),
    ).toBeInTheDocument();
    expect(createUserMock).not.toHaveBeenCalled();
  });

  it('mostra e oculta a senha e a confirmação', async () => {
    renderSignup();
    const password = screen.getByLabelText(/^senha/i);
    const confirm = screen.getByLabelText(/confirme a senha/i);
    expect(password).toHaveAttribute('type', 'password');
    expect(confirm).toHaveAttribute('type', 'password');

    await userEvent.click(
      screen.getByRole('button', { name: 'Mostrar senha' }),
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Mostrar confirmação de senha' }),
    );
    expect(password).toHaveAttribute('type', 'text');
    expect(confirm).toHaveAttribute('type', 'text');

    await userEvent.click(
      screen.getByRole('button', { name: 'Ocultar senha' }),
    );
    expect(password).toHaveAttribute('type', 'password');
  });

  it('envia o cadastro válido e exibe erro 422 do servidor por campo', async () => {
    createUserMock.mockRejectedValueOnce(
      new AxiosError('Unprocessable', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 422,
        statusText: 'Unprocessable Entity',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {
          message: 'Erro de validação',
          errors: [
            {
              fieldName: 'username',
              message: 'Este nome de usuário já esta em uso.',
            },
          ],
        },
      }),
    );
    renderSignup();
    await fillValidForm();
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar' }));

    expect(createUserMock).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'joao@example.com',
        fullName: 'João Pedro',
        username: 'joao.pedro',
      }),
    );
    expect(await screen.findByText(/já esta em uso/i)).toBeInTheDocument();
  });
  it('com e-mail enviado, promete a confirmação e entra no feed', async () => {
    createUserMock.mockResolvedValueOnce({
      status: 201,
      data: { emailConfirmationSent: true },
    } as never);
    const { login } = renderSignup();
    await fillValidForm();
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar' }));

    expect(
      await screen.findByText(/enviamos um e-mail de confirmação para você/i),
    ).toBeInTheDocument();
    expect(login).toHaveBeenCalledWith('joao.pedro', 'Senha@123', '/feed');
  });

  it('sem e-mail enviado (false), avisa sem prometer e leva ao perfil', async () => {
    createUserMock.mockResolvedValueOnce({
      status: 201,
      data: { emailConfirmationSent: false },
    } as never);
    const { login } = renderSignup();
    await fillValidForm();
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar' }));

    expect(
      await screen.findByText(
        /conta foi criada, mas não foi possível enviar o e-mail de confirmação agora/i,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/perfil > reenviar e-mail de confirmação/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/enviamos um e-mail de confirmação para você/i),
    ).not.toBeInTheDocument();
    expect(login).toHaveBeenCalledWith('joao.pedro', 'Senha@123', '/profile');
  });

  it('sem o campo na resposta, também não promete o e-mail', async () => {
    createUserMock.mockResolvedValueOnce({ status: 201, data: {} } as never);
    const { login } = renderSignup();
    await fillValidForm();
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar' }));

    expect(
      await screen.findByText(
        /não foi possível enviar o e-mail de confirmação agora/i,
      ),
    ).toBeInTheDocument();
    expect(login).toHaveBeenCalledWith('joao.pedro', 'Senha@123', '/profile');
  });

  it('mostra os botões sociais também no cadastro (#580)', async () => {
    providersMock.mockResolvedValue([{ provider: 'GITHUB' }]);
    renderSignup();

    const providerButton = await screen.findByRole('link', {
      name: /continuar com github/i,
    });
    expect(providerButton).toHaveAttribute(
      'href',
      'http://localhost:8080/auth/oauth/github/authorize',
    );
  });

  it('sem provedor habilitado, o cadastro não mostra botões sociais', async () => {
    providersMock.mockResolvedValue([]);
    renderSignup();

    expect(
      await screen.findByRole('button', { name: 'Cadastrar' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/ou continue com/i)).not.toBeInTheDocument();
  });

  it('mostra o @ livre ao digitar um nome de usuário disponível (#588)', async () => {
    availabilityMock.mockResolvedValue({
      username: 'joao.pedro',
      available: true,
    });
    renderSignup();

    await userEvent.type(
      screen.getByLabelText(/nome de usuário/i),
      'joao.pedro',
    );

    expect(await screen.findByText(/@joao\.pedro está livre/i)).toBeVisible();
  });

  it('mostra o @ em uso quando a disponibilidade responde ocupado (#588)', async () => {
    availabilityMock.mockResolvedValue({ username: 'feed', available: false });
    renderSignup();

    await userEvent.type(screen.getByLabelText(/nome de usuário/i), 'feed');

    expect(
      await screen.findByText(/este nome de usuário já está em uso/i),
    ).toBeVisible();
  });

  it('falha na disponibilidade não trava o cadastro (#588)', async () => {
    availabilityMock.mockRejectedValue(new Error('rede fora'));
    renderSignup();

    await userEvent.type(
      screen.getByLabelText(/nome de usuário/i),
      'joao.pedro',
    );

    // Sem dica de livre/em uso e o formulário segue utilizável: a
    // conferência que vale é a do envio.
    expect(
      screen.queryByText(/está livre|já está em uso/i),
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText(/nome de usuário/i)).toHaveValue('joao.pedro');
  });
});
