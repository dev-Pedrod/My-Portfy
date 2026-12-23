import { api } from '../../../shared/api/client';

export type ExternalProviderName = 'GOOGLE' | 'GITHUB' | 'LINKEDIN' | 'FAKE';

export type ExternalProvider = {
  provider: ExternalProviderName;
};

export type ExternalIdentity = {
  provider: ExternalProviderName;
  emailAtLink: string | null;
  emailVerified: boolean;
  linkedAt: string | null;
  lastLoginAt: string | null;
};

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080';

/**
 * URL de navegação para iniciar o fluxo no back (redirect ao
 * provedor). Não é chamada de API: é o navegador indo ao endpoint
 * que redireciona, pela mesma base que o cliente HTTP usa.
 */
export function externalAuthorizeUrl(
  provider: ExternalProviderName,
  intent?: 'link',
): string {
  const base = `${API_BASE_URL}/auth/oauth/${provider.toLowerCase()}/authorize`;
  return intent === 'link' ? `${base}?intent=link` : base;
}

/** Provedores habilitados no back (sem configuração, não aparece). */
export async function getExternalProviders(): Promise<ExternalProvider[]> {
  const response = await api.get<ExternalProvider[]>('/auth/oauth/providers');
  return response.data;
}

/** Vínculos externos do usuário logado. */
export async function getExternalIdentities(): Promise<ExternalIdentity[]> {
  const response = await api.get<ExternalIdentity[]>(
    '/users/me/external-identities',
  );
  return response.data;
}

/** Desvincula um provedor da conta logada. */
export async function unlinkExternalIdentity(
  provider: ExternalProviderName,
): Promise<void> {
  await api.delete(`/users/me/external-identities/${provider}`);
}
