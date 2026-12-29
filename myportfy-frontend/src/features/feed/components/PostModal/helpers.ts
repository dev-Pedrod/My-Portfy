import {
  getApiErrorCode,
  getApiStatus,
} from '../../../../shared/api/api-error';

// O detector do 403 de e-mail não confirmado mora no módulo da
// confirmação (#1068), compartilhado com comentários e filas;
// o re-export mantém os imports existentes do modal.
export { isEmailConfirmationError } from '../../../auth/email-confirmation';

export const MESSAGES = {
  error: 'Ops! Não foi possível finalizar a ação..',
  emptyPost: 'A publicação está vazia.',
  imageFailedAfterCreate:
    'A publicação foi criada, mas não foi possível enviar a imagem. Salve de novo para enviar só a imagem que falta.',
  imageFailedAfterUpdate:
    'As alterações foram salvas, mas não foi possível enviar a imagem. Salve de novo para enviar só o que falta.',
  frameFailedAfterCreate:
    'A publicação foi criada, mas o ajuste de uma foto não foi salvo. Salve de novo para aplicar só o ajuste que falta.',
  frameFailedAfterUpdate:
    'As alterações foram salvas, mas o ajuste de uma foto não foi aplicado. Salve de novo para aplicar só o ajuste que falta.',
  editConflict:
    'Esta publicação foi alterada em outro lugar. Seu texto está mantido aqui: salvar de novo grava o seu texto por cima da versão atual.',
} as const;

/**
 * 409 EDIT_CONFLICT do locking otimista (#665): a publicação mudou
 * desde que a edição abriu. O modal fica aberto com o texto
 * digitado; só a versão guardada é recarregada.
 */
export function isEditConflictError(error: unknown): boolean {
  return (
    getApiStatus(error) === 409 && getApiErrorCode(error) === 'EDIT_CONFLICT'
  );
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
