import { api } from '../../../shared/api/client';

export type AuthConfig = {
  /** O servidor exige o desafio anti-robô neste ambiente (#905). */
  captchaRequired: boolean;
};

/**
 * Configuração pública de autenticação. Fonte única do desafio
 * (#905): quem decide se o Turnstile é exigido é o servidor (pela
 * secret dele); a site key do front, sozinha, não liga nem desliga.
 */
export async function getAuthConfig(): Promise<AuthConfig> {
  const response = await api.get<AuthConfig>('/auth/config');
  return response.data;
}
