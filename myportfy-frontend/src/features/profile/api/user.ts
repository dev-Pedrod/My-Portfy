import { api } from '../../../shared/api/client';
import type { Gender, User } from '../../../shared/types/user';

/** Dados completos do usuário logado (GET /api/users/me). */
export async function getCurrentUser() {
  const response = await api.get<User>('/users/me');
  return response.data;
}

/**
 * Exclui a própria conta (DELETE /api/users/{publicId}) (#754): o
 * back apaga as publicações, desativa a conta e revoga todas as
 * sessões; a tela só confirma e encerra a sessão local.
 */
export async function deleteAccount(publicId: string): Promise<void> {
  await api.delete(`/users/${publicId}`);
}

export type UpdateCurrentUserData = {
  fullName: string;
  birthDate?: string;
  gender?: Gender;
  showInteractions?: boolean;
  /** Quem vê o contador de visualizações dos posts (#621/#622). */
  viewCountVisibility?: 'PUBLIC' | 'ONLY_AUTHOR';
  username?: string;
  email?: string;
  biography?: string;
  /** Versão carregada no GET /users/me (#665); defasada = 409. */
  version?: number;
};

/** Atualiza os dados básicos do usuário logado (PUT /api/users/me). */
export async function updateCurrentUser(data: UpdateCurrentUserData) {
  const response = await api.put<User>('/users/me', data);
  return response.data;
}

export type ChangePasswordData = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

/** Troca a senha do usuário logado (PUT /api/users/me/password). */
export async function changePassword(data: ChangePasswordData) {
  return api.put('/users/me/password', data);
}

/**
 * Troca a foto de perfil (POST /users/picture): sobe o arquivo
 * original (#523) e devolve a URL nova gravada pelo back (recorte
 * quadrado centralizado e validação de tipo/tamanho lá).
 */
export async function uploadProfilePicture(file: File): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  const response = await api.post<{ profilePictureURL: string }>(
    '/users/picture',
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } },
  );
  return response.data.profilePictureURL;
}

/** Remove a foto de perfil; o avatar volta ao padrão do gênero. */
export async function deleteProfilePicture(): Promise<void> {
  await api.delete('/users/delete-profile-picture');
}
