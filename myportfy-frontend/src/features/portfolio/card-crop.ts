import type { CSSProperties } from 'react';

import type { PortfolioItem } from './types';

/**
 * Ajuste de recorte da imagem do card do portfólio (#519): ponto
 * focal (fração 0–1) + escala (1–4) sobre o enquadramento cover.
 * O padrão (0.5, 0.5, 1) é o cover centrado, sem estilo inline.
 */
export type CardCrop = {
  focusX: number;
  focusY: number;
  scale: number;
};

export const CARD_CROP_DEFAULT: CardCrop = {
  focusX: 0.5,
  focusY: 0.5,
  scale: 1,
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export const resolveCardCrop = (
  item: Pick<PortfolioItem, 'imageFocusX' | 'imageFocusY' | 'imageScale'>,
): CardCrop => ({
  focusX: clamp(item.imageFocusX ?? CARD_CROP_DEFAULT.focusX, 0, 1),
  focusY: clamp(item.imageFocusY ?? CARD_CROP_DEFAULT.focusY, 0, 1),
  scale: clamp(item.imageScale ?? CARD_CROP_DEFAULT.scale, 1, 4),
});

export const hasCardCrop = (item: Parameters<typeof resolveCardCrop>[0]) => {
  const crop = resolveCardCrop(item);
  return (
    crop.focusX !== CARD_CROP_DEFAULT.focusX ||
    crop.focusY !== CARD_CROP_DEFAULT.focusY ||
    crop.scale !== CARD_CROP_DEFAULT.scale
  );
};

/**
 * Estilo inline da imagem do card. Sem ajuste salvo devolve
 * undefined para o CSS padrão (cover centrado) valer como antes.
 */
export const cardCropStyle = (
  item: Parameters<typeof resolveCardCrop>[0],
): CSSProperties | undefined => {
  if (!hasCardCrop(item)) return undefined;
  const { focusX, focusY, scale } = resolveCardCrop(item);
  const position = `${focusX * 100}% ${focusY * 100}%`;
  return {
    objectPosition: position,
    transformOrigin: position,
    transform: scale > 1 ? `scale(${scale})` : undefined,
  };
};

/** Arrastar a imagem move o foco na direção oposta ao gesto. */
export const panCardCrop = (
  crop: CardCrop,
  deltaX: number,
  deltaY: number,
  width: number,
  height: number,
): CardCrop => ({
  ...crop,
  focusX: clamp(crop.focusX - (width > 0 ? deltaX / width : 0), 0, 1),
  focusY: clamp(crop.focusY - (height > 0 ? deltaY / height : 0), 0, 1),
});

/** Zoom multiplicativo sobre a escala atual, preso à faixa 1–4. */
export const zoomCardCrop = (crop: CardCrop, factor: number): CardCrop => ({
  ...crop,
  scale: clamp(crop.scale * factor, 1, 4),
});

/** Patch que volta o ajuste ao padrão (ex.: ao trocar a imagem). */
export const clearedCardCrop = {
  imageFocusX: CARD_CROP_DEFAULT.focusX,
  imageFocusY: CARD_CROP_DEFAULT.focusY,
  imageScale: CARD_CROP_DEFAULT.scale,
};
