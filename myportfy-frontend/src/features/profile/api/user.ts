import { api } from '../../../shared/api/client';
import { compressImage } from '../../../shared/lib/image-compression';
import type { Gender, User } from '../../../shared/types/user';

/** Dados completos do usuário logado (GET /api/users/me). */
export async function getCurrentUser() {
  const response = await api.get<User>('/users/me');
  return response.data;
}

export type UpdateCurrentUserData = {
  fullName: string;
  birthDate?: string;
  gender?: Gender;
  showInteractions?: boolean;
  username?: string;
  email?: string;
  biography?: string;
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
 * Troca a foto de perfil (POST /users/picture): comprime no cliente
 * como nos demais uploads e devolve a URL nova gravada pelo back
 * (recorte quadrado centralizado e validação de tipo/tamanho lá).
 */
export async function uploadProfilePicture(file: File): Promise<string> {
  const compressed = await compressImage(file, { maxDimension: 612 });
  const formData = new FormData();
  formData.append('file', compressed);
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
