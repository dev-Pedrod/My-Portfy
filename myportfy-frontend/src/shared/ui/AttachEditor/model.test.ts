import { describe, expect, it } from 'vitest';

import {
  DEFAULT_EDIT,
  applyColorMatrix,
  clampEdit,
  composeFilter,
  cropRectInPhoto,
  effectiveRatio,
  filterMatrixFromCss,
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

  it('filterMatrixFromCss: texto vazio é null; função fora do editor é erro', () => {
    expect(filterMatrixFromCss('')).toBeNull();
    expect(filterMatrixFromCss('   ')).toBeNull();
    expect(() => filterMatrixFromCss('invert(1)')).toThrow(
      'unsupported-filter-function: invert',
    );
  });

  it('applyColorMatrix: P&B iguala os canais pela luminância da especificação', () => {
    const matrix = filterMatrixFromCss('grayscale(1)');
    expect(matrix).not.toBeNull();
    const data = new Uint8ClampedArray([200, 100, 50, 255, 30, 60, 90, 128]);
    applyColorMatrix(data, matrix!);
    // 0.2126*200 + 0.7152*100 + 0.0722*50 = 117.65; idem 55.79 no 2º pixel.
    expect(Array.from(data)).toEqual([118, 118, 118, 255, 56, 56, 56, 128]);
  });

  it('applyColorMatrix: brightness(0.5) corta os canais pela metade', () => {
    const data = new Uint8ClampedArray([200, 100, 50, 255]);
    applyColorMatrix(data, filterMatrixFromCss('brightness(0.5)')!);
    expect(Array.from(data)).toEqual([100, 50, 25, 255]);
  });

  it('applyColorMatrix: a lista compõe na ordem do CSS (preset, depois ajustes)', () => {
    const css = composeFilter(edit({ filter: 'bw', brightness: -50 }));
    const data = new Uint8ClampedArray([200, 100, 50, 255]);
    applyColorMatrix(data, filterMatrixFromCss(css)!);
    // Luminância 117.65 primeiro; brightness(0.5) depois: 58.8.
    expect(Array.from(data)).toEqual([59, 59, 59, 255]);
  });

  it('applyColorMatrix: saturate(1) e contrast(1) são identidade', () => {
    const data = new Uint8ClampedArray([12, 200, 99, 255]);
    applyColorMatrix(
      data,
      filterMatrixFromCss('saturate(1) contrast(1) brightness(1)')!,
    );
    expect(Array.from(data)).toEqual([12, 200, 99, 255]);
  });
});
