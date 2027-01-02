import { describe, expect, it } from 'vitest';

import {
  cardCropStyle,
  panCardCrop,
  resolveCardCrop,
  zoomCardCrop,
  type CardCrop,
} from './card-crop';

const base: CardCrop = { focusX: 0.5, focusY: 0.5, scale: 1 };

describe('cardCropStyle', () => {
  it('sem ajuste (ou nos padrões) não gera estilo inline', () => {
    expect(cardCropStyle({})).toBeUndefined();
    expect(
      cardCropStyle({ imageFocusX: 0.5, imageFocusY: 0.5, imageScale: 1 }),
    ).toBeUndefined();
  });

  it('foco vira object-position e origem do transform', () => {
    const style = cardCropStyle({ imageFocusX: 0.25, imageFocusY: 0.75 });
    expect(style?.objectPosition).toBe('25% 75%');
    expect(style?.transformOrigin).toBe('25% 75%');
    expect(style?.transform).toBeUndefined();
  });

  it('escala maior que 1 vira transform scale', () => {
    const style = cardCropStyle({ imageScale: 2.5 });
    expect(style?.transform).toBe('scale(2.5)');
    expect(style?.objectPosition).toBe('50% 50%');
  });

  it('valores fora da faixa são presos ao limite', () => {
    const crop = resolveCardCrop({
      imageFocusX: 2,
      imageFocusY: -1,
      imageScale: 9,
    });
    expect(crop).toEqual({ focusX: 1, focusY: 0, scale: 4 });
  });
});

describe('panCardCrop e zoomCardCrop', () => {
  it('arrastar para a direita move o foco para a esquerda', () => {
    const next = panCardCrop(base, 50, 0, 200, 100);
    expect(next.focusX).toBeCloseTo(0.25);
    expect(next.focusY).toBe(0.5);
  });

  it('o foco não sai da faixa 0–1', () => {
    expect(panCardCrop(base, 10_000, 0, 200, 100).focusX).toBe(0);
    expect(panCardCrop(base, -10_000, 0, 200, 100).focusX).toBe(1);
  });

  it('zoom multiplica e prende entre 1 e 4', () => {
    expect(zoomCardCrop(base, 2).scale).toBe(2);
    expect(zoomCardCrop(base, 100).scale).toBe(4);
    expect(zoomCardCrop({ ...base, scale: 2 }, 0.1).scale).toBe(1);
  });
});
