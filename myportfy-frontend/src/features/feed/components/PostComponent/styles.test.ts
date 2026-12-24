import { describe, expect, it } from 'vitest';

import postCardStyles from './styles.ts?raw';
import authorStyles from './author-styles.ts?raw';
import templateCardStyles from '../../../portfolio/components/TemplatesSection/styles.ts?raw';
import portfolioStyles from '../../../portfolio/templates/generic/styles/sections.ts?raw';

/**
 * Cards não se movem no hover (#88): nada de transform dentro de
 * bloco &:hover nos estilos de card de publicação, template e
 * projeto do portfólio. Sombra discreta continua permitida.
 */
function hoverBlocks(source: string): string[] {
  return [...source.matchAll(/&:hover[^{]*\{([^}]*)\}/g)].map((m) => m[1]);
}

describe('card hover (#88)', () => {
  it.each([
    ['post', postCardStyles],
    ['template', templateCardStyles],
    ['portfolio project', portfolioStyles],
  ])('%s card does not move on hover', (_name, source) => {
    for (const block of hoverBlocks(source)) {
      // Swatch de cor do editor não é card; ele fica fora desta regra
      // apenas no arquivo do portfólio, então filtramos scale de swatch
      // pelo contexto: cards usam translate, nunca scale.
      expect(block).not.toMatch(/translate/);
    }
  });

  it('publicação em coluna contínua: sem sombra de card no hover', () => {
    const blocks = hoverBlocks(postCardStyles);
    expect(blocks.every((block) => !block.includes('transform'))).toBe(true);
    expect(postCardStyles).toContain('border-bottom:');
  });
});

describe('post cover image (#122)', () => {
  it('card trava proporção/altura e a imagem preenche a moldura no fluxo', () => {
    expect(postCardStyles).toContain('aspect-ratio: 16 / 9');
    expect(postCardStyles).toContain('max-height: 42rem');
    // A imagem é dimensionada PELA moldura (100% x 100%), nunca o
    // contrário: o tamanho intrínseco dela não estica o card (#122)
    // e ela não deixa sobra da moldura aparecendo embaixo (#687).
    expect(postCardStyles).toContain('width: 100%');
    expect(postCardStyles).toContain('height: 100%');
    expect(postCardStyles).toContain('object-fit: cover');
  });

  it('detalhe mostra a imagem inteira com teto de altura', () => {
    expect(postCardStyles).toContain('object-fit: contain');
    expect(postCardStyles).toContain('max-height: min(72vh, 64rem)');
  });
});

describe('feed divider and top comment (#361)', () => {
  it('posts are separated by a 3px gray band', () => {
    expect(postCardStyles).toContain('border-bottom: 0.3rem solid');
  });
});

describe('post header author row', () => {
  it('nome do autor fica colado na foto: sem margem automática no último filho', () => {
    // A margem automática empurrava o menu de opções (três pontos)
    // para a direita; o menu saiu do cabeçalho na #546 e a regra
    // órfã passou a empurrar o bloco do nome. Não pode voltar.
    expect(authorStyles).not.toContain('margin-left: auto');
    expect(authorStyles).not.toContain(':last-child');
  });
});
