import {
  uploadPortfolioCardImage,
  uploadPortfolioLogo,
  uploadPortfolioPhoto,
} from '../../api/portfolio';
import type { Portfolio } from '../../types';

/**
 * Imagens escolhidas no editor que ainda não subiram (#1230).
 *
 * Anexar não chama a API: o arquivo fica neste registro, a prévia
 * usa a URL local do navegador (object URL) e o documento guarda
 * essa URL. O envio acontece só dentro do Salvar, que troca cada
 * URL local pela definitiva antes do PUT. Arquivo testado e
 * descartado nunca chega ao servidor, e a faxina de órfãos do
 * provedor deixa de ser necessária para o que o editor gera.
 */

export type PendingImageKind = 'photo' | 'logo' | 'card';

type PendingImage = { file: File; kind: PendingImageKind };

const pending = new Map<string, PendingImage>();

const PHOTO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const PHOTO_MAX_BYTES = 15 * 1024 * 1024;
const LOGO_MAX_BYTES = 15 * 1024 * 1024;
const LOGO_SVG_MAX_BYTES = 512 * 1024;

export const PHOTO_FILE_ERROR =
  'Não foi possível usar a foto. Use PNG, JPG ou WebP de até 15MB.';
export const LOGO_FILE_ERROR =
  'Não foi possível usar a logo. Use PNG, JPG ou WebP de até 15MB, ou SVG de até 512KB.';

/** Espelha a validação do servidor de fotos (tipo e tamanho). */
export function photoFileError(file: File): string | null {
  if (!PHOTO_TYPES.includes(file.type) || file.size > PHOTO_MAX_BYTES) {
    return PHOTO_FILE_ERROR;
  }
  return null;
}

/** Espelha a validação do servidor de logos (raster ou SVG). */
export function logoFileError(file: File): string | null {
  if (file.type === 'image/svg+xml') {
    return file.size > LOGO_SVG_MAX_BYTES ? LOGO_FILE_ERROR : null;
  }
  if (!PHOTO_TYPES.includes(file.type) || file.size > LOGO_MAX_BYTES) {
    return LOGO_FILE_ERROR;
  }
  return null;
}

/** `true` para a URL local de uma imagem ainda não enviada. */
export function isPendingImageUrl(value: string | null | undefined): boolean {
  return !!value && pending.has(value);
}

/**
 * Registra o arquivo e devolve a URL local para o documento. Se o
 * campo já tinha uma pendência, ela é substituída e liberada.
 */
export function stagePendingImage(
  file: File,
  kind: PendingImageKind,
  previousUrl?: string | null,
): string {
  if (previousUrl) {
    releasePendingImage(previousUrl);
  }
  const url = URL.createObjectURL(file);
  pending.set(url, { file, kind });
  return url;
}

/** Esquece a pendência (troca, remoção ou descarte do rascunho). */
export function releasePendingImage(url: string | null | undefined): void {
  if (!url) return;
  if (pending.delete(url)) {
    URL.revokeObjectURL(url);
  }
}

/**
 * Limpa URLs locais mortas de um documento restaurado: a URL de
 * uma sessão anterior não resolve mais e a pendência dela não
 * existe; o campo volta a ficar vazio em vez de quebrar a prévia
 * e o Salvar.
 */
export function dropStalePendingUrls(portfolio: Portfolio): Portfolio {
  const clean = (value: string | null | undefined) =>
    value && value.startsWith('blob:') && !pending.has(value)
      ? null
      : (value ?? null);
  return {
    ...portfolio,
    photoUrl: clean(portfolio.photoUrl),
    logoImageUrl: clean(portfolio.logoImageUrl),
    sections: portfolio.sections.map((section) => ({
      ...section,
      items: section.items.map((item) => ({
        ...item,
        imageUrl: clean(item.imageUrl),
      })),
    })),
  };
}

/** Libera toda pendência que o documento não referencia mais. */
export function releaseUnreferencedPendingImages(portfolio: Portfolio): void {
  const referenced = new Set<string>();
  if (portfolio.photoUrl) referenced.add(portfolio.photoUrl);
  if (portfolio.logoImageUrl) referenced.add(portfolio.logoImageUrl);
  portfolio.sections.forEach((section) =>
    section.items.forEach((item) => {
      if (item.imageUrl) referenced.add(item.imageUrl);
    }),
  );
  [...pending.keys()].forEach((url) => {
    if (!referenced.has(url)) {
      releasePendingImage(url);
    }
  });
}

const uploaders: Record<PendingImageKind, (file: File) => Promise<string>> = {
  photo: uploadPortfolioPhoto,
  logo: uploadPortfolioLogo,
  card: uploadPortfolioCardImage,
};

/**
 * Sobe as pendências presentes no documento e devolve o documento
 * com as URLs definitivas. Duas fases: primeiro todos os envios;
 * só com todos de pé, o registro é limpo e as URLs locais,
 * revogadas. Se um envio falhar, nada muda e o Salvar pode ser
 * tentado de novo.
 */
export async function resolvePendingImages(
  portfolio: Portfolio,
): Promise<Portfolio> {
  const present: Array<{ url: string; entry: PendingImage }> = [];
  const collect = (value: string | null | undefined) => {
    if (!value) return;
    const entry = pending.get(value);
    if (entry) present.push({ url: value, entry });
  };
  collect(portfolio.photoUrl);
  collect(portfolio.logoImageUrl);
  portfolio.sections.forEach((section) =>
    section.items.forEach((item) => collect(item.imageUrl)),
  );
  if (present.length === 0) return portfolio;

  const resolved = new Map<string, string>();
  for (const { url, entry } of present) {
    resolved.set(url, await uploaders[entry.kind](entry.file));
  }

  const swap = (value: string | null | undefined) =>
    value ? (resolved.get(value) ?? value) : (value ?? null);
  const next: Portfolio = {
    ...portfolio,
    photoUrl: swap(portfolio.photoUrl),
    logoImageUrl: swap(portfolio.logoImageUrl),
    sections: portfolio.sections.map((section) => ({
      ...section,
      items: section.items.map((item) => ({
        ...item,
        imageUrl: swap(item.imageUrl),
      })),
    })),
  };
  present.forEach(({ url }) => releasePendingImage(url));
  // O que sobrou no registro não está mais no documento (seção
  // excluída, troca por URL digitada): libera também.
  releaseUnreferencedPendingImages(next);
  return next;
}
