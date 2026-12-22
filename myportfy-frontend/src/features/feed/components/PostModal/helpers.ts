import {
  getApiErrorCode,
  getApiErrorMessage,
  getApiStatus,
} from '../../../../shared/api/api-error';

export const MESSAGES = {
  update: 'Publicação editada com sucesso!',
  create: 'Publicação bem-sucedida!',
  error: 'Ops! Não foi possível finalizar a ação..',
  emailConfirmation:
    'Você precisa confirmar seu e-mail para fazer postagens. Confira sua caixa de entrada ou reenvie o e-mail de confirmação.',
  imageFailedAfterCreate:
    'Publicação criada, mas não foi possível enviar a imagem. Ela foi publicada sem imagem.',
  imageFailedAfterUpdate:
    'Alterações salvas, mas não foi possível enviar a imagem.',
} as const;

/**
 * 403 de e-mail não confirmado: a sessão é válida, só falta confirmar
 * o e-mail. Detecta pelo código estável do back (com fallback para a
 * mensagem validada) para oferecer o reenvio em vez de tratar como
 * sessão inválida.
 */
export function isEmailConfirmationError(error: unknown): boolean {
  if (getApiStatus(error) !== 403) return false;
  if (getApiErrorCode(error) === 'EMAIL_NOT_CONFIRMED') return true;
  const message = getApiErrorMessage(error, '').toLowerCase();
  // "confirmar seu e-mail", "confirme o e-mail", "email not confirmed"...
  return message.includes('confirm');
}

/**
 * Id do post criado: corpo numérico da resposta ou, em APIs antigas,
 * o header Location. Nunca 0/NaN (isso chamava upload-image/0 e o
 * back respondia "Nenhuma postagem encontrada").
 */
export function createdPostId(response: {
  data?: unknown;
  headers?: Record<string, unknown>;
}): number | null {
  const fromBody = Number(response.data);
  if (Number.isInteger(fromBody) && fromBody > 0) return fromBody;
  const location = response.headers?.location;
  if (typeof location === 'string') {
    const fromLocation = Number(location.split('/').filter(Boolean).pop());
    if (Number.isInteger(fromLocation) && fromLocation > 0) {
      return fromLocation;
    }
  }
  return null;
}
