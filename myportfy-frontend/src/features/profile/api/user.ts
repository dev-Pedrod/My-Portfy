import { api, UPLOAD_TIMEOUT_MS } from '../../../shared/api/client';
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
  /** Texto livre do gênero "Outro" (#589); só vai ao back com gender = OTHER. */
  genderDescription?: string;
  showInteractions?: boolean;
  /** Quem vê o contador de visualizações dos posts (#621/#622). */
  viewCountVisibility?: 'PUBLIC' | 'ONLY_AUTHOR';
  username?: string;
  biography?: string;
  /**
   * Escolha de avatar (#1166): documento JSON da biblioteca ou do
   * montador; string vazia limpa a escolha (volta ao padrão) e
   * ausente não altera.
   */
  avatarChoice?: string;
  /** Versão carregada no GET /users/me (#665); defasada = 409. */
  version?: number;
};

/** Estado mínimo da troca de e-mail pendente (POST /users/me/email-change, #1057). */
export type EmailChangeResponse = {
  pendingEmail: string;
  step: 'AWAITING_RELEASE' | 'AWAITING_CONFIRMATION';
  /** Destino mascarado do link da etapa atual (ex.: "ab***@gmail.com"). */
  destinationEmail: string;
};

/**
 * Abre a troca de e-mail pendente (#1057): senha atual + e-mail
 * novo. Nada muda até o fluxo concluir pelos links.
 */
export async function requestEmailChange(data: {
  newEmail: string;
  currentPassword: string;
}) {
  const response = await api.post<EmailChangeResponse>(
    '/users/me/email-change',
    data,
  );
  return response.data;
}

/** Cancela a troca de e-mail pendente (#1057); idempotente no back. */
export async function cancelEmailChange(): Promise<void> {
  await api.post('/users/me/email-change/cancel');
}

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
    {
      headers: { 'Content-Type': 'multipart/form-data' },
      // #1225: upload usa o teto próprio de upload, como os demais;
      // com o timeout geral de 45s o front declarava falha em
      // subida fria com o back ainda processando.
      timeout: UPLOAD_TIMEOUT_MS,
    },
  );
  return response.data.profilePictureURL;
}

/** Remove a foto de perfil; o avatar volta ao padrão do gênero. */
export async function deleteProfilePicture(): Promise<void> {
  await api.delete('/users/delete-profile-picture');
}
