import type { CSSProperties } from "react";

import type { Portfolio } from "./types";

/**
 * Ajuste da foto do hero (zoom, posição e tamanho de exibição).
 * Campos opcionais no portfólio: todos null/ausentes reproduzem o
 * visual padrão (CSS do HeroArt: largura 104%, left 50%, top 13%).
 * Com qualquer ajuste salvo, o estilo inline abaixo assume, usando
 * os padrões para os campos que continuarem null.
 */
export const PHOTO_DEFAULTS = {
  zoom: 1,
  positionX: 50,
  positionY: 13,
  size: 104,
} as const;

export const PHOTO_LIMITS = {
  zoom: { min: 1, max: 3 },
  positionX: { min: 0, max: 100 },
  positionY: { min: -20, max: 80 },
  size: { min: 40, max: 160 },
  rotation: { min: -180, max: 180 },
} as const;

/** Formas da máscara da foto do hero (null/ausente = blob orgânico). */
export type PhotoShape = NonNullable<Portfolio["photoShape"]>;

export const PHOTO_SHAPES: Array<{ value: PhotoShape; label: string }> = [
  { value: "blob", label: "Orgânica" },
  { value: "circle", label: "Círculo" },
  { value: "rounded", label: "Quadrado arredondado" },
  { value: "arch", label: "Arco" },
  { value: "rectangle", label: "Retângulo" },
  { value: "none", label: "Sem máscara" },
];

export const resolvePhotoShape = (
  portfolio: Pick<Portfolio, "photoShape">,
): PhotoShape =>
  PHOTO_SHAPES.some((shape) => shape.value === portfolio.photoShape)
    ? (portfolio.photoShape as PhotoShape)
    : "blob";

export const resolvePhotoRotation = (
  portfolio: Pick<Portfolio, "photoRotation">,
) =>
  clampPhotoValue(portfolio.photoRotation ?? 0, PHOTO_LIMITS.rotation);

export const clampPhotoValue = (
  value: number,
  limits: { min: number; max: number },
) => Math.min(limits.max, Math.max(limits.min, value));

type PhotoAdjustment = Pick<
  Portfolio,
  | "photoZoom"
  | "photoPositionX"
  | "photoPositionY"
  | "photoSize"
  | "photoShape"
  | "photoRotation"
>;

export const hasPhotoAdjustment = (portfolio: PhotoAdjustment) =>
  portfolio.photoZoom != null ||
  portfolio.photoPositionX != null ||
  portfolio.photoPositionY != null ||
  portfolio.photoSize != null ||
  portfolio.photoShape != null ||
  portfolio.photoRotation != null;

/** Valores efetivos (salvos ou padrão), já limitados às faixas válidas. */
export const resolvePhotoAdjustment = (portfolio: PhotoAdjustment) => ({
  zoom: clampPhotoValue(
    portfolio.photoZoom ?? PHOTO_DEFAULTS.zoom,
    PHOTO_LIMITS.zoom,
  ),
  positionX: clampPhotoValue(
    portfolio.photoPositionX ?? PHOTO_DEFAULTS.positionX,
    PHOTO_LIMITS.positionX,
  ),
  positionY: clampPhotoValue(
    portfolio.photoPositionY ?? PHOTO_DEFAULTS.positionY,
    PHOTO_LIMITS.positionY,
  ),
  size: clampPhotoValue(
    portfolio.photoSize ?? PHOTO_DEFAULTS.size,
    PHOTO_LIMITS.size,
  ),
});

/**
 * Estilo inline da foto no hero. Sem ajuste salvo devolve undefined
 * para o CSS padrão valer exatamente como antes.
 */
export const photoAdjustmentStyle = (
  portfolio: PhotoAdjustment,
): CSSProperties | undefined => {
  if (!hasPhotoAdjustment(portfolio)) return undefined;
  const { zoom, positionX, positionY, size } =
    resolvePhotoAdjustment(portfolio);
  const rotation = resolvePhotoRotation(portfolio);
  return {
    width: `${size}%`,
    left: `${positionX}%`,
    top: `${positionY}%`,
    transform:
      rotation === 0
        ? `translateX(-50%) scale(${zoom})`
        : `translateX(-50%) scale(${zoom}) rotate(${rotation}deg)`,
    transformOrigin: "center top",
  };
};

/** Patch que limpa todos os ajustes (volta ao visual padrão). */
export const clearedPhotoAdjustment: PhotoAdjustment = {
  photoZoom: null,
  photoPositionX: null,
  photoPositionY: null,
  photoSize: null,
  photoShape: null,
  photoRotation: null,
};
