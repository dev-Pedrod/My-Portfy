import type { CSSProperties } from 'react';

import type { PostImage } from '../../types/post';

/**
 * Matemática compartilhada do ajuste da foto do post (#1014):
 * editor (composer) e exibição (feed e post aberto) usam as MESMAS
 * contas — o que a prévia do editor mostra é o que sai no ar.
 *
 * São dois ajustes independentes por foto:
 * - **Feed**: foco (fração 0–1) + escala (1–4) sobre o enquadramento
 *   cover da moldura, no mesmo modelo do recorte dos cards do
 *   portfólio (#519): `object-position` e `transform-origin` no
 *   foco, `transform: scale` por cima. O padrão (0.5, 0.5, 1) é
 *   "sem ajuste" e a exibição não muda nada.
 * - **Post aberto**: um retângulo de corte livre em frações da
 *   foto (x, y, largura, altura), ou `null` = foto inteira.
 */

export type FeedFrame = {
  focusX: number;
  focusY: number;
  scale: number;
};

export type DetailCrop = {
  x: number;
  y: number;
  width: number;
  height: number;
};

/** Ajuste completo de uma foto: enquadramento do feed + corte do detalhe. */
export type ImageFrame = FeedFrame & {
  detailCrop: DetailCrop | null;
};

export const FEED_FRAME_DEFAULT: FeedFrame = {
  focusX: 0.5,
  focusY: 0.5,
  scale: 1,
};

export const IMAGE_FRAME_DEFAULT: ImageFrame = {
  ...FEED_FRAME_DEFAULT,
  detailCrop: null,
};

export const FRAME_SCALE_MIN = 1;
export const FRAME_SCALE_MAX = 4;
/** Lado mínimo do corte, em fração da foto (a API impõe o mesmo). */
export const DETAIL_CROP_MIN_SIZE = 0.1;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

type FeedFrameFields = Pick<PostImage, 'focusX' | 'focusY' | 'scale'>;

/** Foco/escala de uma foto da API, presos às faixas e com o padrão no vazio. */
export const resolveFeedFrame = (
  image?: FeedFrameFields | null,
): FeedFrame => ({
  focusX: clamp(image?.focusX ?? FEED_FRAME_DEFAULT.focusX, 0, 1),
  focusY: clamp(image?.focusY ?? FEED_FRAME_DEFAULT.focusY, 0, 1),
  scale: clamp(
    image?.scale ?? FEED_FRAME_DEFAULT.scale,
    FRAME_SCALE_MIN,
    FRAME_SCALE_MAX,
  ),
});

/** Sem ajuste de feed = exatamente o padrão: a exibição de hoje vale. */
export const hasFeedFrame = (frame: FeedFrame): boolean =>
  frame.focusX !== FEED_FRAME_DEFAULT.focusX ||
  frame.focusY !== FEED_FRAME_DEFAULT.focusY ||
  frame.scale !== FEED_FRAME_DEFAULT.scale;

/** Corte do detalhe a partir dos quatro campos da API (juntos ou nenhum). */
export const detailCropOf = (image?: PostImage | null): DetailCrop | null => {
  if (
    !image ||
    image.detailCropX == null ||
    image.detailCropY == null ||
    image.detailCropWidth == null ||
    image.detailCropHeight == null
  ) {
    return null;
  }
  return {
    x: image.detailCropX,
    y: image.detailCropY,
    width: image.detailCropWidth,
    height: image.detailCropHeight,
  };
};

/** Ajuste completo de uma foto da API. */
export const imageFrameOf = (image?: PostImage | null): ImageFrame => ({
  ...resolveFeedFrame(image),
  detailCrop: detailCropOf(image),
});

const detailCropsEqual = (
  a: DetailCrop | null,
  b: DetailCrop | null,
): boolean =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.x === b.x &&
    a.y === b.y &&
    a.width === b.width &&
    a.height === b.height);

/** Igualdade estrutural do ajuste — é ela que decide se há o que salvar. */
export const imageFramesEqual = (a: ImageFrame, b: ImageFrame): boolean =>
  a.focusX === b.focusX &&
  a.focusY === b.focusY &&
  a.scale === b.scale &&
  detailCropsEqual(a.detailCrop, b.detailCrop);

/**
 * Estilo inline da foto no feed com ajuste: cover posicionado pelo
 * foco e zoom em volta dele. Sem ajuste devolve `undefined` — o
 * CSS de hoje (regra híbrida da #857) vale sem nenhuma mudança.
 */
export const feedFrameStyle = (frame: FeedFrame): CSSProperties | undefined => {
  if (!hasFeedFrame(frame)) return undefined;
  const position = `${frame.focusX * 100}% ${frame.focusY * 100}%`;
  return {
    objectPosition: position,
    transformOrigin: position,
    transform: frame.scale > 1 ? `scale(${frame.scale})` : undefined,
  };
};

/** Arrastar a foto move o foco na direção oposta ao gesto (como no #519). */
export const panFeedFrame = (
  frame: FeedFrame,
  deltaX: number,
  deltaY: number,
  width: number,
  height: number,
): FeedFrame => ({
  ...frame,
  focusX: clamp(frame.focusX - (width > 0 ? deltaX / width : 0), 0, 1),
  focusY: clamp(frame.focusY - (height > 0 ? deltaY / height : 0), 0, 1),
});

/** Zoom multiplicativo sobre a escala atual, preso à faixa 1–4. */
export const zoomFeedFrame = (frame: FeedFrame, factor: number): FeedFrame => ({
  ...frame,
  scale: clamp(frame.scale * factor, FRAME_SCALE_MIN, FRAME_SCALE_MAX),
});

/** Zoom absoluto (o controle deslizante do editor), preso à faixa 1–4. */
export const setFeedFrameScale = (
  frame: FeedFrame,
  scale: number,
): FeedFrame => ({
  ...frame,
  scale: clamp(scale, FRAME_SCALE_MIN, FRAME_SCALE_MAX),
});

/** Proporção (largura/altura, em pixels) que o retângulo de corte exibe. */
export const detailCropAspect = (
  crop: DetailCrop,
  naturalRatio: number,
): number => (crop.width * naturalRatio) / crop.height;

/** Mantém o retângulo dentro da foto sem mudar o tamanho dele. */
const clampCropInside = (crop: DetailCrop): DetailCrop => ({
  ...crop,
  x: clamp(crop.x, 0, 1 - crop.width),
  y: clamp(crop.y, 0, 1 - crop.height),
});

/**
 * Maior retângulo com a proporção pedida (em pixels), centrado no
 * ponto dado: é o que os chips de formato do editor aplicam.
 */
export const largestDetailCrop = (
  aspect: number,
  naturalRatio: number,
  center: { x: number; y: number } = { x: 0.5, y: 0.5 },
): DetailCrop => {
  // (w * R) / h = A  →  w = A * h / R: quem manda é o lado que
  // estoura primeiro o quadrado da foto.
  const width = aspect >= naturalRatio ? 1 : aspect / naturalRatio;
  const height = aspect >= naturalRatio ? naturalRatio / aspect : 1;
  return clampCropInside({
    x: center.x - width / 2,
    y: center.y - height / 2,
    width,
    height,
  });
};

/** Arrastar por dentro do retângulo: move sem sair da foto. */
export const moveDetailCrop = (
  crop: DetailCrop,
  deltaX: number,
  deltaY: number,
): DetailCrop =>
  clampCropInside({ ...crop, x: crop.x + deltaX, y: crop.y + deltaY });

export type DetailCropCorner = 'nw' | 'ne' | 'sw' | 'se';

/**
 * Arrastar um canto do retângulo. Sem trava (`aspectLock` nulo), o
 * canto anda livre nas duas direções; com formato travado, a
 * proporção em pixels se mantém: a largura manda, a altura deriva
 * dela e o canto oposto fica ancorado. O tamanho nunca passa da
 * foto nem cai abaixo do mínimo, e a âncora nunca se move.
 */
export const resizeDetailCrop = (
  crop: DetailCrop,
  corner: DetailCropCorner,
  deltaX: number,
  deltaY: number,
  aspectLock: { aspect: number; naturalRatio: number } | null,
): DetailCrop => {
  const left = crop.x;
  const top = crop.y;
  const right = crop.x + crop.width;
  const bottom = crop.y + crop.height;
  const growsRight = corner.includes('e');
  const growsDown = corner.includes('s');

  if (!aspectLock) {
    const newLeft = growsRight
      ? left
      : clamp(left + deltaX, 0, right - DETAIL_CROP_MIN_SIZE);
    const newRight = growsRight
      ? clamp(right + deltaX, left + DETAIL_CROP_MIN_SIZE, 1)
      : right;
    const newTop = growsDown
      ? top
      : clamp(top + deltaY, 0, bottom - DETAIL_CROP_MIN_SIZE);
    const newBottom = growsDown
      ? clamp(bottom + deltaY, top + DETAIL_CROP_MIN_SIZE, 1)
      : bottom;
    return {
      x: newLeft,
      y: newTop,
      width: newRight - newLeft,
      height: newBottom - newTop,
    };
  }

  const anchorX = growsRight ? left : right;
  const anchorY = growsDown ? top : bottom;
  const roomX = growsRight ? 1 - anchorX : anchorX;
  const roomY = growsDown ? 1 - anchorY : anchorY;
  const wantedWidth = clamp(
    crop.width + (growsRight ? deltaX : -deltaX),
    DETAIL_CROP_MIN_SIZE,
    roomX,
  );
  let width = wantedWidth;
  let height = (width * aspectLock.naturalRatio) / aspectLock.aspect;
  if (height > roomY) {
    height = roomY;
    width = (height * aspectLock.aspect) / aspectLock.naturalRatio;
  }
  if (height < DETAIL_CROP_MIN_SIZE) {
    height = DETAIL_CROP_MIN_SIZE;
    width = (height * aspectLock.aspect) / aspectLock.naturalRatio;
  }
  return {
    x: growsRight ? anchorX : anchorX - width,
    y: growsDown ? anchorY : anchorY - height,
    width,
    height,
  };
};

/**
 * Pinça sobre o corte: escala o retângulo em volta do centro dele,
 * sem mudar a proporção e sem sair da foto (o fator efetivo é o
 * que cabe nas duas dimensões).
 */
export const scaleDetailCrop = (
  crop: DetailCrop,
  factor: number,
): DetailCrop => {
  const bounded = Math.min(
    Math.max(
      factor,
      DETAIL_CROP_MIN_SIZE / crop.width,
      DETAIL_CROP_MIN_SIZE / crop.height,
    ),
    1 / crop.width,
    1 / crop.height,
  );
  const width = crop.width * bounded;
  const height = crop.height * bounded;
  return clampCropInside({
    x: crop.x + (crop.width - width) / 2,
    y: crop.y + (crop.height - height) / 2,
    width,
    height,
  });
};

/**
 * Moldura do post aberto com corte: assume a proporção do
 * retângulo e respeita o teto de 85vh encolhendo a largura (nunca
 * distorcendo o retângulo).
 */
export const detailCropFrameStyle = (
  crop: DetailCrop,
  naturalRatio: number,
): CSSProperties => {
  const ratio = detailCropAspect(crop, naturalRatio);
  return {
    aspectRatio: `${ratio}`,
    width: `min(100%, ${Number((85 * ratio).toFixed(4))}vh)`,
    marginInline: 'auto',
  };
};

/**
 * Foto única do post aberto, sem corte (#1149): medida a foto, o
 * elemento assume a largura que a proporção natural pede sob o
 * teto de 85vh — a caixa abraça a foto e a margem automática a
 * centra na moldura, como na moldura do corte acima. Sem isso, a
 * caixa do elemento segue em largura cheia (a largura é definida,
 * então o max-height segura só a altura) e quem centra é o
 * object-fit, por dentro da caixa — a caixa em si não acompanha a
 * foto. Antes da medida não há largura certa para dar: vale o CSS
 * (largura cheia, margem automática zerada).
 */
export const detailPhotoStyle = (naturalRatio: number): CSSProperties => ({
  width: `min(100%, ${Number((85 * naturalRatio).toFixed(4))}vh)`,
  marginInline: 'auto',
});

/**
 * Foto dentro da moldura cortada: ampliada e deslocada para só o
 * retângulo aparecer. As porcentagens de tamanho são da moldura;
 * as de posição, idem — por isso o deslocamento é a posição do
 * corte dividida pelo tamanho dele.
 */
export const detailCropImageStyle = (crop: DetailCrop): CSSProperties => ({
  position: 'absolute',
  width: `${100 / crop.width}%`,
  height: `${100 / crop.height}%`,
  left: `${(-crop.x / crop.width) * 100}%`,
  top: `${(-crop.y / crop.height) * 100}%`,
  maxWidth: 'none',
  maxHeight: 'none',
});
