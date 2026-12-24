import {
  CARD_CROP_DEFAULT,
  resolveCardCrop,
  type CardCrop,
} from '../../../portfolio/card-crop';
import type { Post, PostImage } from '../../types/post';

/** Teto de fotos por publicação (#560): o back impõe o mesmo limite. */
export const MAX_POST_IMAGES = 5;

/**
 * Foto da galeria enquanto o composer está aberto (#560). Cada foto
 * tem o próprio ajuste de recorte: `crop` é o ajuste em edição e
 * `savedCrop` o último ajuste salvo no back (nas fotos novas, o
 * padrão — é assim que elas nascem na galeria).
 *
 * - `saved`: já está na galeria do back, endereçada pelo publicId.
 * - `new`: arquivo local; sobe na ordem da faixa ao publicar/salvar.
 * - `legacy`: post antigo carregado sem a galeria (só a capa em
 *   `imageURL`); segue o fluxo legado de imagem única da #522.
 */
export type ComposerImage = {
  key: string;
  origin: 'saved' | 'new' | 'legacy';
  publicId?: string;
  url: string;
  file?: File;
  crop: CardCrop;
  savedCrop: CardCrop;
};

let keySequence = 0;

const nextKey = () => `composer-image-${(keySequence += 1)}`;

export function composerImageFromSaved(image: PostImage): ComposerImage {
  const crop = resolveCardCrop(image);
  return {
    key: nextKey(),
    origin: 'saved',
    publicId: image.publicId,
    url: image.url,
    crop,
    savedCrop: crop,
  };
}

export function composerImageFromFile(
  file: File,
  previewUrl: string,
): ComposerImage {
  return {
    key: nextKey(),
    origin: 'new',
    url: previewUrl,
    file,
    crop: CARD_CROP_DEFAULT,
    savedCrop: CARD_CROP_DEFAULT,
  };
}

export function composerImageFromLegacyCover(url: string): ComposerImage {
  return {
    key: nextKey(),
    origin: 'legacy',
    url,
    crop: CARD_CROP_DEFAULT,
    savedCrop: CARD_CROP_DEFAULT,
  };
}

/** Galeria inicial do composer de edição, na ordem salva do post. */
export function initialComposerImages(post: Post): ComposerImage[] {
  const saved = [...(post.images ?? [])].sort(
    (a, b) => a.position - b.position,
  );
  if (saved.length > 0) return saved.map(composerImageFromSaved);
  if (post.imageURL) return [composerImageFromLegacyCover(post.imageURL)];
  return [];
}

export const sameCrop = (a: CardCrop, b: CardCrop) =>
  a.focusX === b.focusX && a.focusY === b.focusY && a.scale === b.scale;

/** Move um item da lista e devolve a lista nova (sem mutar a original). */
export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0) return items;
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/** Para onde a seleção vai quando o item `removed` sai da lista. */
export function selectionAfterRemoval(
  selected: number,
  removed: number,
  newLength: number,
): number {
  if (newLength <= 0) return 0;
  if (removed < selected) return selected - 1;
  return Math.min(selected, newLength - 1);
}

/** Para onde a seleção vai quando o item `from` é movido para `to`. */
export function selectionAfterMove(
  selected: number,
  from: number,
  to: number,
): number {
  if (selected === from) return to;
  if (from < selected && to >= selected) return selected - 1;
  if (from > selected && to <= selected) return selected + 1;
  return selected;
}
