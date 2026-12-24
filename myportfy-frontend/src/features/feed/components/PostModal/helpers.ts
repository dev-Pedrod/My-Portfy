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
  cropFailedAfterSave:
    'Publicação salva, mas não foi possível salvar o ajuste da imagem.',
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
 * PublicId do post criado (#569): corpo da resposta ou o fim do
 * header Location. Vazio vira null (isso chamava upload-image sem
 * id e o back respondia "Nenhuma postagem encontrada").
 */
export function createdPostId(response: {
  data?: unknown;
  headers?: Record<string, unknown>;
}): string | null {
  if (typeof response.data === 'string' && response.data) {
    return response.data;
  }
  const location = response.headers?.location;
  if (typeof location === 'string') {
    return location.split('/').filter(Boolean).pop() ?? null;
  }
  return null;
}
