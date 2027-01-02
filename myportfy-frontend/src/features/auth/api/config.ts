import { api } from '../../../shared/api/client';

export type AuthConfig = {
  /** O servidor exige o desafio anti-robô neste ambiente (#905). */
  captchaRequired: boolean;
  /**
   * Widget de teste neste ambiente (#1231): o servidor valida no
   * dublê local e o componente emite o token sem carregar o script
   * do provedor. Só o ambiente de testes recebe true.
   */
  captchaTestWidget: boolean;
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
