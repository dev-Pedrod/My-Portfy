import { api } from '../../../shared/api/client';
import type { Password, User } from '../../../shared/types/user';

export type LoginCredentials = {
  username: string;
  password: string;
  /**
   * Token do desafio anti-robô (#880): o login só o exige depois
   * do limiar de falhas; fora da janela ele nem é enviado.
   */
  turnstileToken?: string;
};

/**
 * Autentica no back-end. Em caso de sucesso o back-end define o
 * cookie httpOnly `myportfy_token`; a resposta traz o identificador
 * público do usuário no header `user_public_id` (contrato da API).
 */
export async function authenticate(credentials: LoginCredentials) {
  return api.post('/login', credentials);
}

/** Encerra a sessão no back-end (limpa o cookie httpOnly). */
export async function logoutSession() {
  return api.post('/auth/logout');
}

export async function forgotPassword(email: string, turnstileToken?: string) {
  return api.post('/auth/forgot-password', null, {
    params: { email, ...(turnstileToken ? { turnstileToken } : {}) },
  });
}

/**
 * Pedido de reativacao de conta excluida (#763): a resposta e
 * generica por desenho (anti-enumeracao) — o front mostra a mesma
 * mensagem exista ou nao conta na janela de 30 dias.
 */
export async function requestReactivation(email: string) {
  return api.post('/auth/reactivate', null, { params: { email } });
}

/**
 * Confirmação do link de reativacao (#763): valida o token de uso
 * unico. POST explícito da página de confirmação (#1225): abrir a
 * página não consome o token.
 */
export async function reactivateUser(token: string) {
  return api.post('/users/reactivate-user', null, { params: { token } });
}

/**
 * Reenvia o e-mail de confirmação para o usuário logado (sessão pelo
 * cookie httpOnly). Usado quando uma ação é bloqueada com 403 por
 * e-mail ainda não confirmado — a sessão continua válida.
 */
export async function resendConfirmationEmail() {
  return api.post('/auth/resend-confirmation');
}

/**
 * Confirmação do link de conta (#1057): a página
 * /confirmar-email/:token chama o endpoint no clique explícito
 * (#1225). Com a sessão do próprio usuário aberta, o back renova
 * o cookie.
 */
export async function confirmAccount(token: string) {
  return api.post('/users/confirm-account', null, { params: { token } });
}

/**
 * Confirmação do link de liberação da troca de e-mail (#1057,
 * Modelo B): libera a troca e dispara o link de confirmação ao
 * e-mail novo. POST explícito da página (#1225).
 */
export async function releaseEmailChange(token: string) {
  return api.post('/users/email-change/release', null, { params: { token } });
}

/** Confirmação do link da troca de e-mail (#1057, POST da #1225). */
export async function confirmEmailChange(token: string) {
  return api.post('/users/email-change/confirm', null, { params: { token } });
}

/**
 * Resposta do cadastro (POST /users). `emailConfirmationSent` diz se o
 * e-mail de confirmação realmente saiu; ausente em APIs antigas, caso
 * em que o front não deve prometer o envio.
 */
export type CreateUserResponse = {
  emailConfirmationSent?: boolean;
};

export async function createUser(data: User, turnstileToken?: string) {
  return api.post<CreateUserResponse>(
    '/users',
    turnstileToken ? { ...data, turnstileToken } : data,
  );
}

export type UsernameAvailability = {
  username: string;
  available: boolean;
};

/**
 * Disponibilidade de username (#588): endpoint público que devolve
 * só o booleano — formato inválido, reservado e ocupado são a mesma
 * resposta. Nunca haverá o equivalente para e-mail.
 */
export async function checkUsernameAvailability(username: string) {
  const response = await api.get<UsernameAvailability>(
    '/users/username-availability',
    { params: { username } },
  );
  return response.data;
}

export async function resetPassword(token: string, data: Password) {
  return api.put('/users/reset-password', data, { params: { token } });
}

export async function getUserByPublicId(publicId: string) {
  const response = await api.get<User>(`/users/${publicId}`);
  return response.data;
}
