import { describe, expect, it } from 'vitest';

import {
  DETAIL_CROP_MIN_SIZE,
  FEED_FRAME_DEFAULT,
  detailCropAspect,
  detailCropFrameStyle,
  detailCropImageStyle,
  detailCropOf,
  detailPhotoStyle,
  feedFrameStyle,
  hasFeedFrame,
  imageFrameOf,
  imageFramesEqual,
  largestDetailCrop,
  moveDetailCrop,
  panFeedFrame,
  resizeDetailCrop,
  resolveFeedFrame,
  scaleDetailCrop,
  setFeedFrameScale,
  zoomFeedFrame,
  type DetailCrop,
  type FeedFrame,
} from './feed-image-frame';

const baseFrame: FeedFrame = { focusX: 0.5, focusY: 0.5, scale: 1 };
const baseCrop: DetailCrop = { x: 0.2, y: 0.2, width: 0.5, height: 0.5 };

/** Compara retângulos campo a campo, sem brigar com ponto flutuante. */
const expectCropCloseTo = (actual: DetailCrop, expected: DetailCrop) => {
  expect(actual.x).toBeCloseTo(expected.x);
  expect(actual.y).toBeCloseTo(expected.y);
  expect(actual.width).toBeCloseTo(expected.width);
  expect(actual.height).toBeCloseTo(expected.height);
};

describe('resolveFeedFrame e hasFeedFrame (#1014)', () => {
  it('sem campos (ou sem foto) vale o padrão = sem ajuste', () => {
    expect(resolveFeedFrame(null)).toEqual(FEED_FRAME_DEFAULT);
    expect(resolveFeedFrame({})).toEqual(FEED_FRAME_DEFAULT);
    expect(hasFeedFrame(resolveFeedFrame({}))).toBe(false);
  });

  it('valores fora da faixa são presos ao limite', () => {
    expect(resolveFeedFrame({ focusX: 2, focusY: -1, scale: 9 })).toEqual({
      focusX: 1,
      focusY: 0,
      scale: 4,
    });
    expect(resolveFeedFrame({ scale: 0.2 }).scale).toBe(1);
  });

  it('qualquer desvio do padrão conta como ajuste', () => {
    expect(hasFeedFrame({ focusX: 0.4, focusY: 0.5, scale: 1 })).toBe(true);
    expect(hasFeedFrame({ focusX: 0.5, focusY: 0.5, scale: 1.5 })).toBe(true);
    expect(hasFeedFrame(baseFrame)).toBe(false);
  });
});

describe('feedFrameStyle (#1014)', () => {
  it('sem ajuste não gera estilo inline — a exibição de hoje vale', () => {
    expect(feedFrameStyle(baseFrame)).toBeUndefined();
  });

  it('foco vira object-position e origem; escala > 1 vira transform', () => {
    const style = feedFrameStyle({ focusX: 0.25, focusY: 0.75, scale: 2.5 });
    expect(style?.objectPosition).toBe('25% 75%');
    expect(style?.transformOrigin).toBe('25% 75%');
    expect(style?.transform).toBe('scale(2.5)');
    expect(
      feedFrameStyle({ focusX: 0.25, focusY: 0.5, scale: 1 })?.transform,
    ).toBeUndefined();
  });
});

describe('panFeedFrame e zoom (#1014)', () => {
  it('arrastar para a direita move o foco para a esquerda (e volta)', () => {
    const moved = panFeedFrame(baseFrame, 50, 20, 200, 100);
    expect(moved.focusX).toBeCloseTo(0.25);
    expect(moved.focusY).toBeCloseTo(0.3);
    // Ida e volta: o gesto inverso devolve o foco ao ponto de partida.
    const back = panFeedFrame(moved, -50, -20, 200, 100);
    expect(back.focusX).toBeCloseTo(0.5);
    expect(back.focusY).toBeCloseTo(0.5);
  });

  it('o foco não sai da faixa 0–1', () => {
    expect(panFeedFrame(baseFrame, 10_000, 0, 200, 100).focusX).toBe(0);
    expect(panFeedFrame(baseFrame, -10_000, 0, 200, 100).focusX).toBe(1);
  });

  it('zoom multiplicativo e absoluto prendem entre 1 e 4', () => {
    expect(zoomFeedFrame(baseFrame, 2).scale).toBe(2);
    expect(zoomFeedFrame(baseFrame, 100).scale).toBe(4);
    expect(zoomFeedFrame({ ...baseFrame, scale: 2 }, 0.1).scale).toBe(1);
    expect(setFeedFrameScale(baseFrame, 3.25).scale).toBe(3.25);
    expect(setFeedFrameScale(baseFrame, 0).scale).toBe(1);
  });
});

describe('detailCropOf e imageFramesEqual (#1014)', () => {
  it('os quatro campos juntos viram retângulo; faltando um, não há corte', () => {
    expect(
      detailCropOf({
        publicId: 'img',
        url: 'u',
        position: 0,
        detailCropX: 0.1,
        detailCropY: 0.2,
        detailCropWidth: 0.8,
        detailCropHeight: 0.5,
      }),
    ).toEqual({ x: 0.1, y: 0.2, width: 0.8, height: 0.5 });
    expect(
      detailCropOf({
        publicId: 'img',
        url: 'u',
        position: 0,
        detailCropX: 0.1,
        detailCropY: 0.2,
        detailCropWidth: 0.8,
      }),
    ).toBeNull();
    expect(detailCropOf(null)).toBeNull();
  });

  it('imageFrameOf junta feed e corte; a igualdade é estrutural', () => {
    const a = imageFrameOf({
      publicId: 'img',
      url: 'u',
      position: 0,
      focusX: 0.3,
      detailCropX: 0.1,
      detailCropY: 0.1,
      detailCropWidth: 0.5,
      detailCropHeight: 0.5,
    });
    expect(a).toEqual({
      focusX: 0.3,
      focusY: 0.5,
      scale: 1,
      detailCrop: { x: 0.1, y: 0.1, width: 0.5, height: 0.5 },
    });
    expect(imageFramesEqual(a, { ...a })).toBe(true);
    expect(imageFramesEqual(a, { ...a, scale: 2 })).toBe(false);
    expect(imageFramesEqual(a, { ...a, detailCrop: null })).toBe(false);
    expect(
      imageFramesEqual(
        { ...a, detailCrop: { x: 0.1, y: 0.1, width: 0.5, height: 0.5 } },
        a,
      ),
    ).toBe(true);
  });
});

describe('largestDetailCrop e detailCropAspect (#1014)', () => {
  it('ida e volta: o maior retângulo de um formato tem esse formato', () => {
    // Foto 4:3 (proporção natural 4/3).
    for (const aspect of [1, 4 / 5, 3 / 2, 16 / 9]) {
      const crop = largestDetailCrop(aspect, 4 / 3);
      expect(detailCropAspect(crop, 4 / 3)).toBeCloseTo(aspect);
      expect(crop.x).toBeGreaterThanOrEqual(0);
      expect(crop.y).toBeGreaterThanOrEqual(0);
      expect(crop.x + crop.width).toBeLessThanOrEqual(1 + 1e-9);
      expect(crop.y + crop.height).toBeLessThanOrEqual(1 + 1e-9);
    }
  });

  it('formato mais largo que a foto usa a largura toda; mais alto, a altura toda', () => {
    const wide = largestDetailCrop(16 / 9, 4 / 3);
    expect(wide.width).toBeCloseTo(1);
    expect(wide.height).toBeCloseTo(0.75);
    const tall = largestDetailCrop(4 / 5, 4 / 3);
    expect(tall.height).toBeCloseTo(1);
    expect(tall.width).toBeCloseTo(0.6);
  });

  it('nasce centrado e respeita o centro pedido', () => {
    const centered = largestDetailCrop(1, 2);
    expect(centered.x + centered.width / 2).toBeCloseTo(0.5);
    expect(centered.y + centered.height / 2).toBeCloseTo(0.5);
    const cornered = largestDetailCrop(1, 2, { x: 0.1, y: 0.1 });
    expect(cornered.x).toBe(0);
    expect(cornered.y).toBe(0);
  });
});

describe('moveDetailCrop (#1014)', () => {
  it('move nas duas direções e prende nas bordas sem mudar o tamanho', () => {
    expectCropCloseTo(moveDetailCrop(baseCrop, 0.1, -0.05), {
      x: 0.3,
      y: 0.15,
      width: 0.5,
      height: 0.5,
    });
    expectCropCloseTo(moveDetailCrop(baseCrop, 5, 5), {
      x: 0.5,
      y: 0.5,
      width: 0.5,
      height: 0.5,
    });
    expectCropCloseTo(moveDetailCrop(baseCrop, -5, -5), {
      x: 0,
      y: 0,
      width: 0.5,
      height: 0.5,
    });
  });
});

describe('resizeDetailCrop livre (#1014)', () => {
  it('canto se arrasta nas duas direções; a âncora (nw) não se move', () => {
    const next = resizeDetailCrop(baseCrop, 'se', 0.2, 0.1, null);
    expectCropCloseTo(next, { x: 0.2, y: 0.2, width: 0.7, height: 0.6 });
  });

  it('canto nw move a origem e mantém o canto se fixo', () => {
    const next = resizeDetailCrop(baseCrop, 'nw', 0.1, 0.1, null);
    expect(next.x).toBeCloseTo(0.3);
    expect(next.y).toBeCloseTo(0.3);
    expect(next.x + next.width).toBeCloseTo(0.7);
    expect(next.y + next.height).toBeCloseTo(0.7);
  });

  it('não passa da foto nem cai abaixo do tamanho mínimo', () => {
    const huge = resizeDetailCrop(baseCrop, 'se', 5, 5, null);
    expect(huge.width).toBeCloseTo(0.8);
    expect(huge.height).toBeCloseTo(0.8);
    const tiny = resizeDetailCrop(baseCrop, 'se', -5, -5, null);
    expect(tiny.width).toBeCloseTo(DETAIL_CROP_MIN_SIZE);
    expect(tiny.height).toBeCloseTo(DETAIL_CROP_MIN_SIZE);
  });
});

describe('resizeDetailCrop com formato travado (#1014)', () => {
  it('mantém a proporção em pixels e a âncora fixa', () => {
    // Foto 2:1; corte quadrado (1:1) de 0.4 x 0.8 no canto nw.
    const square: DetailCrop = { x: 0.1, y: 0.1, width: 0.4, height: 0.8 };
    const next = resizeDetailCrop(square, 'se', 0.1, 0, {
      aspect: 1,
      naturalRatio: 2,
    });
    expect(detailCropAspect(next, 2)).toBeCloseTo(1);
    expect(next.x).toBeCloseTo(0.1);
    expect(next.y).toBeCloseTo(0.1);
    // A largura pedia 0.5, mas a altura derivada (1.0) estoura o
    // espaço da âncora até a borda (0.9): quem limita é a altura.
    expect(next.width).toBeCloseTo(0.45);
    expect(next.height).toBeCloseTo(0.9);
  });

  it('a altura derivada limita pela borda a partir da âncora', () => {
    const square: DetailCrop = { x: 0.1, y: 0.5, width: 0.4, height: 0.4 };
    // Foto quadrada, formato 1:1: crescer 0.5 na largura pediria
    // 0.9 de altura, mas da âncora (y=0.5) só cabem 0.5.
    const next = resizeDetailCrop(square, 'se', 0.5, 0, {
      aspect: 1,
      naturalRatio: 1,
    });
    expect(next.height).toBeCloseTo(0.5);
    expect(next.width).toBeCloseTo(0.5);
    expect(next.y + next.height).toBeCloseTo(1);
  });

  it('canto nw com trava ancora o canto se', () => {
    const square: DetailCrop = { x: 0.3, y: 0.3, width: 0.4, height: 0.4 };
    const next = resizeDetailCrop(square, 'nw', -0.1, 0, {
      aspect: 1,
      naturalRatio: 1,
    });
    expect(next.x + next.width).toBeCloseTo(0.7);
    expect(next.y + next.height).toBeCloseTo(0.7);
    expect(next.width).toBeCloseTo(0.5);
  });
});

describe('scaleDetailCrop (#1014)', () => {
  it('escala em volta do centro, sem mudar a proporção', () => {
    expectCropCloseTo(scaleDetailCrop(baseCrop, 0.5), {
      x: 0.325,
      y: 0.325,
      width: 0.25,
      height: 0.25,
    });
  });

  it('não passa da foto inteira nem do tamanho mínimo', () => {
    const full = scaleDetailCrop(baseCrop, 100);
    expect(full.width).toBeCloseTo(1);
    expect(full.height).toBeCloseTo(1);
    const tiny = scaleDetailCrop(baseCrop, 0.0001);
    expect(tiny.width).toBeGreaterThanOrEqual(DETAIL_CROP_MIN_SIZE - 1e-9);
    expect(tiny.height).toBeGreaterThanOrEqual(DETAIL_CROP_MIN_SIZE - 1e-9);
  });

  it('perto da borda, o centro cede para o retângulo caber', () => {
    const edge: DetailCrop = { x: 0.8, y: 0.8, width: 0.2, height: 0.2 };
    const next = scaleDetailCrop(edge, 2);
    expect(next.width).toBeCloseTo(0.4);
    expect(next.x + next.width).toBeCloseTo(1);
    expect(next.y + next.height).toBeCloseTo(1);
  });
});

describe('estilos do post aberto cortado (#1014)', () => {
  it('a moldura assume a proporção do corte com teto de 85vh', () => {
    const crop: DetailCrop = { x: 0, y: 0, width: 0.5, height: 1 };
    // Foto 2:1: o corte de meia largura tem proporção 1:1.
    const style = detailCropFrameStyle(crop, 2);
    expect(style.aspectRatio).toBe('1');
    expect(style.width).toBe('min(100%, 85vh)');
  });

  it('a foto é ampliada e deslocada para só o retângulo aparecer', () => {
    const style = detailCropImageStyle({
      x: 0.25,
      y: 0.1,
      width: 0.5,
      height: 0.4,
    });
    expect(style.width).toBe('200%');
    expect(style.height).toBe('250%');
    expect(style.left).toBe('-50%');
    expect(style.top).toBe('-25%');
  });
});

describe('estilo da foto única do post aberto (#1149)', () => {
  it('foto alta: a caixa assume a largura da proporção sob o teto e centra', () => {
    // 450x1000 (proporção 0.45): sob o teto de 85vh, a largura é
    // 85 * 0.45 = 38.25vh — menor que a largura cheia, e a margem
    // inline automática reparte o que sobra dos dois lados.
    const style = detailPhotoStyle(0.45);
    expect(style.width).toBe('min(100%, 38.25vh)');
    expect(style.marginInline).toBe('auto');
  });

  it('foto que cabe sob o teto: a largura cheia vence e nada muda', () => {
    // Paisagem 2:1: 85 * 2 = 170vh passa da largura cheia, então o
    // min() devolve os 100% de hoje.
    const style = detailPhotoStyle(2);
    expect(style.width).toBe('min(100%, 170vh)');
    expect(style.marginInline).toBe('auto');
  });
});
