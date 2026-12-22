import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it, vi } from 'vitest';

vi.setConfig({ testTimeout: 20000 });
import { type AuthState } from '../../store';
import { renderWithProviders, seedAuth } from '../../../../test/render';
import { Login } from '.';

function renderLogin(login: AuthState['login']) {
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
    '/signin',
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

    expect(login).toHaveBeenCalledWith('joao', 'Senha123', '/feed');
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

    expect(login).toHaveBeenCalledWith('joao@example.com', 'Senha123', '/feed');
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
});
