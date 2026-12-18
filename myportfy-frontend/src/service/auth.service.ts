import { api } from "../api/api";

export type LoginCredentials = {
  username: string;
  password: string;
};

/**
 * Autentica no back-end. Em caso de sucesso o back-end define o
 * cookie httpOnly `myportfy_token`; a resposta traz o id do usuário
 * no header `user_id` (contrato atual da API).
 */
export async function authenticate(credentials: LoginCredentials) {
  return api.post("/login", credentials);
}

/** Encerra a sessão no back-end (limpa o cookie httpOnly). */
export async function logoutSession() {
  return api.post("/auth/logout");
}

export async function forgotPassword(email: string) {
  return api.post("/auth/forgot-password", null, { params: { email } });
}
