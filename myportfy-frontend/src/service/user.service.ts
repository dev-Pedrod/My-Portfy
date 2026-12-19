import { api } from "../shared/api/client";
import type { Gender, Password, User } from "../types/user";

export async function getUserById(id: string | number) {
  const response = await api.get<User>(`/users/${id}`);
  return response.data;
}

/**
 * Resposta do cadastro (POST /users). `emailConfirmationSent` diz se o
 * e-mail de confirmação realmente saiu; ausente em APIs antigas, caso
 * em que o front não deve prometer o envio.
 */
export type CreateUserResponse = {
  emailConfirmationSent?: boolean;
};

export async function createUser(data: User) {
  return api.post<CreateUserResponse>("/users", data);
}

export async function resetPassword(token: string, data: Password) {
  return api.put("/users/reset-password", data, { params: { token } });
}

/** Dados completos do usuário logado (GET /api/users/me). */
export async function getCurrentUser() {
  const response = await api.get<User>("/users/me");
  return response.data;
}

export type UpdateCurrentUserData = {
  fullName: string;
  birthDate?: string;
  gender?: Gender;
};

/** Atualiza os dados básicos do usuário logado (PUT /api/users/me). */
export async function updateCurrentUser(data: UpdateCurrentUserData) {
  const response = await api.put<User>("/users/me", data);
  return response.data;
}

export type ChangePasswordData = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

/** Troca a senha do usuário logado (PUT /api/users/me/password). */
export async function changePassword(data: ChangePasswordData) {
  return api.put("/users/me/password", data);
}
