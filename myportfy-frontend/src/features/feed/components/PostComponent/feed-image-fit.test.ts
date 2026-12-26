import { describe, expect, it } from 'vitest';

import { FEED_WHOLE_MIN_RATIO, feedImageFit } from './feed-image-fit';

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
