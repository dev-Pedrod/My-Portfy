import { describe, expect, it } from 'vitest';

import {
  FEED_WHOLE_MIN_RATIO,
  feedDesktopFrameRatio,
  feedImageFit,
} from './feed-image-fit';

/**
 * Regressão da #857: fotos largas e 4:5 saíam cortadas nas
 * laterais pelo cover universal da #829. A regra híbrida mostra
 * a foto inteira a partir de 4:5 e mantém o corte no retrato
 * extremo.
 */
describe('feedImageFit (#857)', () => {
  it('foto quadrada (1:1) sai inteira — e preenche a moldura do mesmo jeito', () => {
    expect(feedImageFit(1)).toBe('contain');
  });

  it('4:5 (0,8) é o corte: sai inteira', () => {
    expect(feedImageFit(FEED_WHOLE_MIN_RATIO)).toBe('contain');
    expect(feedImageFit(4 / 5)).toBe('contain');
  });

  it('paisagem larga (16:9) sai inteira, sem cortar as laterais', () => {
    expect(feedImageFit(16 / 9)).toBe('contain');
  });

  it('retrato extremo (9:16) continua cortado no centro (cover)', () => {
    expect(feedImageFit(9 / 16)).toBe('cover');
  });

  it('logo abaixo do corte (0,79) ainda é cover', () => {
    expect(feedImageFit(0.79)).toBe('cover');
  });

  it('sem medida (imagem não carregou) vale o cover de hoje', () => {
    expect(feedImageFit(null)).toBe('cover');
    expect(feedImageFit(undefined)).toBe('cover');
  });
});

/**
 * Regressão da #924: no desktop a foto larga inteira ficava na
 * moldura 1:1 com ~136px de faixa em cima e embaixo. Acima de
 * 821px a moldura abraça a proporção da foto inteira (o estilo
 * aplica o teto de 85vh); abaixo do corte — e nos demais casos —
 * a moldura segue o quadrado, e esta função devolve null.
 */
describe('feedDesktopFrameRatio (#924)', () => {
  it('paisagem larga (16:9) abraça a própria proporção', () => {
    expect(feedDesktopFrameRatio(16 / 9)).toBe(16 / 9);
  });

  it('4:5 (0,8) também abraça: é o ramo inteiro da #857', () => {
    expect(feedDesktopFrameRatio(FEED_WHOLE_MIN_RATIO)).toBe(0.8);
  });

  it('foto quadrada (1:1) fica no quadrado: null (sem teto novo)', () => {
    expect(feedDesktopFrameRatio(1)).toBeNull();
  });

  it('retrato extremo (9:16) segue no quadrado em cover: null', () => {
    expect(feedDesktopFrameRatio(9 / 16)).toBeNull();
  });

  it('logo abaixo do corte (0,79) é cover: null', () => {
    expect(feedDesktopFrameRatio(0.79)).toBeNull();
  });

  it('sem medida (imagem não carregou) a moldura é o quadrado: null', () => {
    expect(feedDesktopFrameRatio(null)).toBeNull();
    expect(feedDesktopFrameRatio(undefined)).toBeNull();
  });
});
