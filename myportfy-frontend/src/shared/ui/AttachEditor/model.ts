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
 * prévia usa na folha de estilo e a queima converte o MESMO
 * texto na matriz de cor equivalente (filterMatrixFromCss):
 * o que se vê é o que sai no arquivo, em qualquer navegador.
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

/**
 * Matriz de cor 4x5 (linhas R, G, B, A; colunas r, g, b, a e o
 * deslocamento, este em 0..255) equivalente a um filtro CSS,
 * nas definições da especificação de efeitos de filtro: cada
 * função vira uma matriz afim sobre os canais e a lista se
 * compõe na ordem em que aparece. É a forma de aplicar o
 * filtro pixel a pixel (applyColorMatrix) sem depender do
 * ctx.filter do canvas, que o Safari não implementa: lá a
 * atribuição é ignorada em silêncio e a foto saía sem o
 * filtro (#1167).
 */
export type ColorMatrix = number[];

const IDENTITY_MATRIX: ColorMatrix = [
  1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0,
];

/** Matriz composta: aplica `second` primeiro e `first` depois. */
function multiplyMatrices(
  first: ColorMatrix,
  second: ColorMatrix,
): ColorMatrix {
  const out = new Array<number>(20).fill(0);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 5; col++) {
      let sum = col === 4 ? first[row * 5 + 4] : 0;
      for (let k = 0; k < 4; k++) {
        sum += first[row * 5 + k] * second[k * 5 + col];
      }
      out[row * 5 + col] = sum;
    }
  }
  return out;
}

function brightnessMatrix(amount: number): ColorMatrix {
  return [
    amount,
    0,
    0,
    0,
    0,
    0,
    amount,
    0,
    0,
    0,
    0,
    0,
    amount,
    0,
    0,
    0,
    0,
    0,
    1,
    0,
  ];
}

function contrastMatrix(amount: number): ColorMatrix {
  const offset = 127.5 * (1 - amount);
  return [
    amount,
    0,
    0,
    0,
    offset,
    0,
    amount,
    0,
    0,
    offset,
    0,
    0,
    amount,
    0,
    offset,
    0,
    0,
    0,
    1,
    0,
  ];
}

function saturateMatrix(amount: number): ColorMatrix {
  const s = amount;
  return [
    0.213 + 0.787 * s,
    0.715 - 0.715 * s,
    0.072 - 0.072 * s,
    0,
    0,
    0.213 - 0.213 * s,
    0.715 + 0.285 * s,
    0.072 - 0.072 * s,
    0,
    0,
    0.213 - 0.213 * s,
    0.715 - 0.715 * s,
    0.072 + 0.928 * s,
    0,
    0,
    0,
    0,
    0,
    1,
    0,
  ];
}

/** Interpola a identidade com a matriz cheia pelo fator (0 a 1). */
function blendWithIdentity(full: ColorMatrix, amount: number): ColorMatrix {
  return full.map(
    (value, index) =>
      IDENTITY_MATRIX[index] + (value - IDENTITY_MATRIX[index]) * amount,
  );
}

function grayscaleMatrix(amount: number): ColorMatrix {
  const luminance = [0.2126, 0.7152, 0.0722];
  return blendWithIdentity(
    [...luminance, 0, 0, ...luminance, 0, 0, ...luminance, 0, 0, 0, 0, 0, 1, 0],
    amount,
  );
}

function sepiaMatrix(amount: number): ColorMatrix {
  return blendWithIdentity(
    [
      0.393, 0.769, 0.189, 0, 0, 0.349, 0.686, 0.168, 0, 0, 0.272, 0.534, 0.131,
      0, 0, 0, 0, 0, 1, 0,
    ],
    amount,
  );
}

function hueRotateMatrix(degrees: number): ColorMatrix {
  const radians = (degrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return [
    0.213 + cos * 0.787 - sin * 0.213,
    0.715 - cos * 0.715 - sin * 0.715,
    0.072 - cos * 0.072 + sin * 0.928,
    0,
    0,
    0.213 - cos * 0.213 + sin * 0.143,
    0.715 + cos * 0.285 + sin * 0.14,
    0.072 - cos * 0.072 - sin * 0.283,
    0,
    0,
    0.213 - cos * 0.213 - sin * 0.787,
    0.715 - cos * 0.715 + sin * 0.715,
    0.072 + cos * 0.928 + sin * 0.072,
    0,
    0,
    0,
    0,
    0,
    1,
    0,
  ];
}

const FILTER_FUNCTION_PATTERN = /([a-z-]+)\((-?[\d.]+)(deg)?\)/g;

function matrixForFunction(name: string, value: number): ColorMatrix {
  switch (name) {
    case 'brightness':
      return brightnessMatrix(value);
    case 'contrast':
      return contrastMatrix(value);
    case 'saturate':
      return saturateMatrix(value);
    case 'grayscale':
      return grayscaleMatrix(value);
    case 'sepia':
      return sepiaMatrix(value);
    case 'hue-rotate':
      return hueRotateMatrix(value);
    default:
      throw new Error(`unsupported-filter-function: ${name}`);
  }
}

/**
 * Converte o texto de um filtro CSS (o de composeFilter) na
 * matriz de cor equivalente. Texto vazio devolve null (sem
 * filtro); função fora do conjunto que o editor emite lança
 * erro, para a queima falhar em vez de gravar a foto sem o
 * efeito.
 */
export function filterMatrixFromCss(css: string): ColorMatrix | null {
  const trimmed = css.trim();
  if (!trimmed) return null;
  let composed = IDENTITY_MATRIX;
  let matched = false;
  for (const match of trimmed.matchAll(FILTER_FUNCTION_PATTERN)) {
    matched = true;
    composed = multiplyMatrices(
      matrixForFunction(match[1], Number(match[2])),
      composed,
    );
  }
  if (!matched) throw new Error(`unsupported-filter: ${css}`);
  return composed;
}

/**
 * Aplica a matriz aos pixels (RGBA em linha, alfa intacto),
 * com tabelas de contribuição por canal para o passe único
 * ficar barato mesmo em foto de celular: 9 consultas e somas
 * por pixel, sem divisão nem função por canal.
 */
export function applyColorMatrix(
  data: Uint8ClampedArray,
  matrix: ColorMatrix,
): void {
  const tables: Float32Array[] = [];
  for (let outChannel = 0; outChannel < 3; outChannel++) {
    for (let inChannel = 0; inChannel < 3; inChannel++) {
      const coefficient = matrix[outChannel * 5 + inChannel];
      const table = new Float32Array(256);
      for (let value = 0; value < 256; value++) {
        table[value] = coefficient * value;
      }
      tables.push(table);
    }
  }
  const [
    rFromR,
    rFromG,
    rFromB,
    gFromR,
    gFromG,
    gFromB,
    bFromR,
    bFromG,
    bFromB,
  ] = tables;
  const rOffset = matrix[4];
  const gOffset = matrix[9];
  const bOffset = matrix[14];
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    data[i] = rFromR[r] + rFromG[g] + rFromB[b] + rOffset;
    data[i + 1] = gFromR[r] + gFromG[g] + gFromB[b] + gOffset;
    data[i + 2] = bFromR[r] + bFromG[g] + bFromB[b] + bOffset;
  }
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
