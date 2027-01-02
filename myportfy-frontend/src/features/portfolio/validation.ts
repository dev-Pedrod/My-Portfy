import type { Portfolio } from './types';
import { richTextPlainText } from '../../shared/rich-text/rich-text';

/**
 * Limites dos campos do editor, espelhando a validação do back-end
 * (PUT /templates/me). O front valida antes de salvar para mostrar o
 * erro inline no campo, sem depender da resposta 422.
 */
export const PORTFOLIO_LIMITS = {
  displayName: 80,
  headline: 120,
  bio: 500,
  photoUrl: 2048,
} as const;

/** `true` só para URL absoluta http/https com host (nada de javascript:, data: etc.). */
export function isHttpUrl(value: string | null | undefined): boolean {
  if (!value) return false;
  try {
    const url = new URL(value.trim());
    return (
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      url.hostname.length > 0
    );
  } catch {
    return false;
  }
}

/**
 * URL de imagem exibível no editor e na página: http/https, ou a
 * URL local (blob:) de uma imagem escolhida e ainda não enviada
 * (#1230), que só existe na sessão de quem a criou.
 */
export function previewImageUrl(
  value: string | null | undefined,
): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (trimmed.startsWith('blob:')) return trimmed;
  return safeHttpUrl(trimmed);
}

/** URL segura para renderizar (img/link); inválida vira `null` e cai no fallback visual. */
export function safeHttpUrl(value: string | null | undefined): string | null {
  return isHttpUrl(value) ? (value as string).trim() : null;
}

export type PortfolioFieldErrors = Partial<
  Record<'displayName' | 'headline' | 'bio' | 'photoUrl', string>
>;

export function validatePortfolioFields(
  portfolio: Pick<Portfolio, 'displayName' | 'headline' | 'bio' | 'photoUrl'>,
): PortfolioFieldErrors {
  const errors: PortfolioFieldErrors = {};

  const displayName = portfolio.displayName?.trim() ?? '';
  if (!displayName) {
    errors.displayName = 'Informe o nome exibido.';
  } else if (displayName.length > PORTFOLIO_LIMITS.displayName) {
    errors.displayName = `O nome exibido deve ter no máximo ${PORTFOLIO_LIMITS.displayName} caracteres.`;
  }

  if ((portfolio.headline?.length ?? 0) > PORTFOLIO_LIMITS.headline) {
    errors.headline = `A headline deve ter no máximo ${PORTFOLIO_LIMITS.headline} caracteres.`;
  }

  if (richTextPlainText(portfolio.bio).length > PORTFOLIO_LIMITS.bio) {
    errors.bio = `A bio deve ter no máximo ${PORTFOLIO_LIMITS.bio} caracteres.`;
  }

  const photoUrl = portfolio.photoUrl?.trim() ?? '';
  // A URL local (blob:) é a foto escolhida e ainda não enviada
  // (#1230): válida no editor; o Salvar a troca pela definitiva
  // antes do envio, então ela nunca chega ao servidor.
  if (photoUrl && !photoUrl.startsWith('blob:') && !isHttpUrl(photoUrl)) {
    errors.photoUrl =
      'Informe uma URL de foto válida, começando com http:// ou https://, ou deixe o campo vazio.';
  } else if (photoUrl.length > PORTFOLIO_LIMITS.photoUrl) {
    errors.photoUrl = `A URL da foto deve ter no máximo ${PORTFOLIO_LIMITS.photoUrl} caracteres.`;
  }

  return errors;
}

export function hasPortfolioFieldErrors(errors: PortfolioFieldErrors): boolean {
  return Object.keys(errors).length > 0;
}
