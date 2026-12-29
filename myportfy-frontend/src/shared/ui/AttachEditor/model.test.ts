import { describe, expect, it } from 'vitest';

import {
  DEFAULT_EDIT,
  clampEdit,
  composeFilter,
  cropRectInPhoto,
  effectiveRatio,
  isEdited,
  windowAspect,
  type AttachEdit,
} from './model';

const edit = (partial: Partial<AttachEdit>): AttachEdit => ({
  ...DEFAULT_EDIT,
  ...partial,
});

describe('AttachEditor model (#1041)', () => {
  it('isEdited: a edição padrão não é edição; qualquer campo mexido é', () => {
    expect(isEdited(DEFAULT_EDIT)).toBe(false);
    expect(isEdited(edit({ zoom: 1.5 }))).toBe(true);
    expect(isEdited(edit({ aspect: 'square' }))).toBe(true);
    expect(isEdited(edit({ rotation: 90 }))).toBe(true);
    expect(isEdited(edit({ brightness: -10 }))).toBe(true);
    expect(isEdited(edit({ filter: 'bw' }))).toBe(true);
  });

  it('composeFilter: neutro é vazio; preset e ajustes se compõem na ordem', () => {
    expect(composeFilter(DEFAULT_EDIT)).toBe('');
    expect(composeFilter(edit({ filter: 'bw' }))).toBe('grayscale(1)');
    expect(composeFilter(edit({ brightness: 20 }))).toBe(
      'brightness(1.200) contrast(1.000) saturate(1.000)',
    );
    expect(composeFilter(edit({ filter: 'vivid', saturation: -50 }))).toBe(
      'saturate(1.45) contrast(1.08) brightness(1.000) contrast(1.000) saturate(0.500)',
    );
  });

  it('effectiveRatio/windowAspect: girar 90° inverte; janela quadrada é 1', () => {
    expect(effectiveRatio(2, 0)).toBe(2);
    expect(effectiveRatio(2, 90)).toBe(0.5);
    expect(effectiveRatio(2, 180)).toBe(2);
    expect(windowAspect(DEFAULT_EDIT, 2)).toBe(2);
    expect(windowAspect(edit({ aspect: 'square' }), 2)).toBe(1);
  });

  it('clampEdit: zoom preso em [1, 3] e deslocamento sem revelar vazio', () => {
    const clamped = clampEdit(edit({ zoom: 9, dx: 5, dy: -5 }), 1);
    expect(clamped.zoom).toBe(3);
    // Foto quadrada em janela quadrada com zoom 3: sobra 2, metade = 1.
    expect(clamped.dx).toBe(1);
    expect(clamped.dy).toBe(-1);
    const semZoom = clampEdit(edit({ dx: 0.4 }), 2);
    expect(semZoom.dx).toBe(0);
  });

  it('cropRectInPhoto: sem edição, a foto inteira; quadrado 16:9 corta os lados', () => {
    const whole = cropRectInPhoto(1600, 900, DEFAULT_EDIT);
    expect(whole).toEqual({ x: 0, y: 0, width: 1600, height: 900 });
    const square = cropRectInPhoto(1600, 900, edit({ aspect: 'square' }));
    expect(square.width).toBe(900);
    expect(square.height).toBe(900);
    expect(square.x).toBe(350);
    expect(square.y).toBe(0);
  });

  it('cropRectInPhoto: zoom 2 no centro mostra um quarto da foto', () => {
    const zoomed = cropRectInPhoto(1600, 900, edit({ zoom: 2 }));
    expect(zoomed.width).toBe(800);
    expect(zoomed.height).toBe(450);
    expect(zoomed.x).toBe(400);
    expect(zoomed.y).toBe(225);
  });
});
