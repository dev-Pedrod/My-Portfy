import {
  getApiErrorCode,
  getApiErrorMessage,
  getApiStatus,
} from '../../shared/api/api-error';
import { useCurrentUser } from '../profile/hooks/useProfile';

/**
 * Escrita sem e-mail confirmado (#1068): o front já sabe da
 * pendência pelo "me" (o mesmo estado do aviso amigável da
 * #1057), então a ação é barrada no clique, sem esperar o 403
 * do servidor — e o aviso nomeia a ação que a pessoa tentou,
 * em vez da frase genérica de postagem que servia para tudo.
 */
export const EMAIL_CONFIRMATION_MESSAGES = {
  interact:
    'Você precisa confirmar seu e-mail para interagir. Confira sua caixa de entrada ou reenvie o e-mail de confirmação.',
  follow:
    'Você precisa confirmar seu e-mail para seguir. Confira sua caixa de entrada ou reenvie o e-mail de confirmação.',
  comment:
    'Você precisa confirmar seu e-mail para comentar. Confira sua caixa de entrada ou reenvie o e-mail de confirmação.',
  publish:
    'Você precisa confirmar seu e-mail para publicar. Confira sua caixa de entrada ou reenvie o e-mail de confirmação.',
} as const;

export type EmailConfirmationAction = keyof typeof EMAIL_CONFIRMATION_MESSAGES;

/**
 * Conta logada com e-mail sabidamente não confirmado. Fora do
 * `false` explícito (carregando, erro, confirmado), não barra:
 * quem decide é o servidor, como sempre foi.
 */
export function useEmailUnconfirmed(): boolean {
  const { data: currentUser } = useCurrentUser();
  return currentUser?.emailConfirmed === false;
}

/**
 * 403 de e-mail não confirmado: a sessão é válida, só falta
 * confirmar o e-mail. Detecta pelo código estável do back (com
 * fallback para a mensagem validada) para oferecer o reenvio em
 * vez de tratar como sessão inválida.
 */
export function isEmailConfirmationError(error: unknown): boolean {
  if (getApiStatus(error) !== 403) return false;
  if (getApiErrorCode(error) === 'EMAIL_NOT_CONFIRMED') return true;
  const message = getApiErrorMessage(error, '').toLowerCase();
  // "confirmar seu e-mail", "confirme o e-mail", "email not confirmed"...
  return message.includes('confirm');
}
