import { describe, expect, it } from 'vitest';

import galleryStripStyles from './gallery-strip-styles.ts?raw';

/**
 * A faixa de fotos do composer rola dentro dela mesma (#679): sem
 * overflow próprio, a soma das miniaturas vazava para a área rolável
 * do modal e a tela inteira ganhava scroll lateral no celular.
 */
function stripBlock(source: string): string {
  const match = source.match(/export const Strip = styled\.div`([\s\S]*?)`;/);
  return match?.[1] ?? '';
}

describe('gallery strip (#679)', () => {
  it('a faixa é o contêiner de rolagem horizontal, sem vazar do modal', () => {
    const strip = stripBlock(galleryStripStyles);
    expect(strip).toContain('overflow-x: auto');
    expect(strip).toContain('min-width: 0');
  });

  it('a barra de rolagem da faixa é invisível', () => {
    const strip = stripBlock(galleryStripStyles);
    expect(strip).toContain('scrollbar-width: none');
    expect(strip).toContain('&::-webkit-scrollbar');
    expect(strip).toContain('display: none');
  });

  it('o padding guarda o botão de remover que sai da miniatura', () => {
    const strip = stripBlock(galleryStripStyles);
    expect(strip).toMatch(/padding: 1rem 0\.8rem 0\.6rem 0;/);
    expect(galleryStripStyles).toContain('top: -0.6rem');
    expect(galleryStripStyles).toContain('right: -0.6rem');
  });
});
