/**
 * Modelo da edição de foto ao anexar (fluxo do LinkedIn,
 * proposta de 2026-12-28): matemática pura da janela de
 * recorte, dos filtros e dos ajustes — sem React nem DOM, para
 * a prévia (CSS) e a queima (canvas) usarem as MESMAS contas.
 *
 * A janela tem proporção fixa (a da foto ou 1:1); quem se move
 * é a foto: zoom sobre o enquadramento que cobre a janela e
 * deslocamento (dx, dy) guardado em frações do tamanho da
 * janela, sempre preso para a foto nunca revelar vazio dentro
 * da janela.
 */

export type FilterId = 'none' | 'bw' | 'warm' | 'cool' | 'vivid';

export type AttachEdit = {
  /** Proporção da janela: a natural da foto ou quadrada (1:1). */
  aspect: 'original' | 'square';
  /** Zoom sobre o enquadramento que cobre a janela (1 a 3). */
  zoom: number;
  /** Deslocamento do centro da foto, em frações da janela. */
  dx: number;
  dy: number;
  /** Rotação em graus, múltiplo de 90 (0, 90, 180, 270). */
  rotation: number;
  /** Ajustes finos, -50 a 50 (0 = neutro). */
  brightness: number;
  contrast: number;
  saturation: number;
  filter: FilterId;
};

export const DEFAULT_EDIT: AttachEdit = {
  aspect: 'original',
  zoom: 1,
  dx: 0,
  dy: 0,
  rotation: 0,
  brightness: 0,
  contrast: 0,
  saturation: 0,
  filter: 'none',
};

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 3;

export const FILTER_PRESETS: Array<{
  id: FilterId;
  label: string;
  css: string;
}> = [
  { id: 'none', label: 'Nenhum', css: '' },
  { id: 'bw', label: 'P&B', css: 'grayscale(1)' },
  {
    id: 'warm',
    label: 'Quente',
    css: 'sepia(0.38) saturate(1.25) hue-rotate(-10deg)',
  },
  {
    id: 'cool',
    label: 'Frio',
    css: 'brightness(1.05) contrast(0.96) saturate(0.78) hue-rotate(12deg)',
  },
  { id: 'vivid', label: 'Vivo', css: 'saturate(1.45) contrast(1.08)' },
];

const filterCssOf = (id: FilterId): string =>
  FILTER_PRESETS.find((preset) => preset.id === id)?.css ?? '';

/**
 * Filtro CSS completo da edição (preset + ajustes finos). A
 * prévia usa na folha de estilo e a queima usa o MESMO texto no
 * ctx.filter do canvas — o que se vê é o que sai no arquivo.
 */
export function composeFilter(edit: AttachEdit): string {
  const parts: string[] = [];
  const preset = filterCssOf(edit.filter);
  if (preset) parts.push(preset);
  if (edit.brightness !== 0 || edit.contrast !== 0 || edit.saturation !== 0) {
    parts.push(
      `brightness(${(1 + edit.brightness / 100).toFixed(3)})`,
      `contrast(${(1 + edit.contrast / 100).toFixed(3)})`,
      `saturate(${(1 + edit.saturation / 100).toFixed(3)})`,
    );
  }
  return parts.join(' ');
}

/** Proporção efetiva (largura/altura) depois da rotação. */
export function effectiveRatio(naturalRatio: number, rotation: number): number {
  return rotation % 180 === 0 ? naturalRatio : 1 / naturalRatio;
}

/** Proporção da janela para a edição (a da foto ou 1). */
export function windowAspect(edit: AttachEdit, naturalRatio: number): number {
  return edit.aspect === 'square'
    ? 1
    : effectiveRatio(naturalRatio, edit.rotation);
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/**
 * Prende o deslocamento (e o zoom) para a foto sempre cobrir a
 * janela: kw/kh são quantas vezes a foto passa da janela em
 * cada eixo; o centro pode andar metade do que sobra.
 */
export function clampEdit(edit: AttachEdit, naturalRatio: number): AttachEdit {
  const ratio = effectiveRatio(naturalRatio, edit.rotation);
  const aspect = windowAspect(edit, naturalRatio);
  const zoom = clamp(edit.zoom, MIN_ZOOM, MAX_ZOOM);
  const kw = zoom * Math.max(1, ratio / aspect);
  const kh = zoom * Math.max(1, aspect / ratio);
  return {
    ...edit,
    zoom,
    dx: clamp(edit.dx, -(kw - 1) / 2, (kw - 1) / 2),
    dy: clamp(edit.dy, -(kh - 1) / 2, (kh - 1) / 2),
  };
}

/** A foto foi editada de verdade? Sem edição, anexa o original. */
export function isEdited(edit: AttachEdit): boolean {
  return (
    edit.aspect !== DEFAULT_EDIT.aspect ||
    edit.zoom !== DEFAULT_EDIT.zoom ||
    edit.dx !== DEFAULT_EDIT.dx ||
    edit.dy !== DEFAULT_EDIT.dy ||
    edit.rotation !== DEFAULT_EDIT.rotation ||
    edit.brightness !== DEFAULT_EDIT.brightness ||
    edit.contrast !== DEFAULT_EDIT.contrast ||
    edit.saturation !== DEFAULT_EDIT.saturation ||
    edit.filter !== DEFAULT_EDIT.filter
  );
}

export type StageLayout = {
  /** Janela dentro do palco (px de tela). */
  winX: number;
  winY: number;
  winW: number;
  winH: number;
  /** Caixa do elemento img (orientação natural, antes de girar). */
  imgW: number;
  imgH: number;
};

/**
 * Layout do palco: a janela é o maior retângulo da proporção
 * escolhida que cabe na área útil; a foto cobre a janela vezes
 * o zoom. As dimensões naturais entram só pela proporção
 * (unidades livres): naturalRatio = largura/altura da foto.
 */
export function computeLayout(
  areaW: number,
  areaH: number,
  pad: number,
  naturalRatio: number,
  edit: AttachEdit,
): StageLayout {
  const aspect = windowAspect(edit, naturalRatio);
  const availW = Math.max(1, areaW - pad * 2);
  const availH = Math.max(1, areaH - pad * 2);
  let winW = availW;
  let winH = winW / aspect;
  if (winH > availH) {
    winH = availH;
    winW = winH * aspect;
  }
  // Dimensões efetivas em unidades da proporção: girada, a foto
  // troca largura e altura.
  const rotated = edit.rotation % 180 !== 0;
  const ew = rotated ? 1 : naturalRatio;
  const eh = rotated ? naturalRatio : 1;
  const scale = Math.max(winW / ew, winH / eh) * edit.zoom;
  return {
    winX: (areaW - winW) / 2,
    winY: (areaH - winH) / 2,
    winW,
    winH,
    imgW: naturalRatio * scale,
    imgH: scale,
  };
}

/**
 * Região da foto efetiva (já girada, em px naturais) que a
 * janela mostra — é o retângulo que a queima desenha.
 */
export function cropRectInPhoto(
  naturalWidth: number,
  naturalHeight: number,
  edit: AttachEdit,
): { x: number; y: number; width: number; height: number } {
  const naturalRatio = naturalWidth / naturalHeight;
  const rotated = edit.rotation % 180 !== 0;
  const ew = rotated ? naturalHeight : naturalWidth;
  const eh = rotated ? naturalWidth : naturalHeight;
  const aspect = windowAspect(edit, naturalRatio);
  // Escala numa janela virtual com a proporção certa: tanto faz
  // o tamanho, o retângulo sai em px naturais pela razão.
  const scale = Math.max(aspect / ew, 1 / eh) * edit.zoom;
  const width = aspect / scale;
  const height = 1 / scale;
  const centerX = ew / 2 - edit.dx * width;
  const centerY = eh / 2 - edit.dy * height;
  return {
    x: clamp(centerX - width / 2, 0, Math.max(0, ew - width)),
    y: clamp(centerY - height / 2, 0, Math.max(0, eh - height)),
    width,
    height,
  };
}
