import { describe, expect, it } from 'vitest';

import stylesSource from './styles.ts?raw';

/** Bloco do styled-component exportado com o nome dado. */
function componentBlock(source: string, name: string): string {
  const start = source.indexOf(`export const ${name}`);
  if (start < 0) throw new Error(`componente ${name} não encontrado`);
  const rest = source.slice(start);
  const next = rest.indexOf('export const ', 1);
  return next < 0 ? rest : rest.slice(0, next);
}

/** Bloco da media query dada dentro do trecho (só declarações simples). */
function mediaBlock(source: string, query: string): string {
  const start = source.indexOf(query);
  if (start < 0) throw new Error(`media query ${query} não encontrada`);
  const rest = source.slice(start);
  const end = rest.indexOf('}');
  return end < 0 ? rest : rest.slice(0, end);
}

describe('feed — topo no celular (#1016)', () => {
  // Regressão da #1016: no celular, o padding-top do Main (fundo da
  // página) e o padding-top da CenterColumn (superfície) somavam
  // 3.2rem de faixa vazia entre a navbar e a barra de abas do feed.
  it('Main zera o padding-top no corte de 820px', () => {
    const main = componentBlock(stylesSource, 'Main');
    const mobile = mediaBlock(main, '@media (max-width: 820px)');
    expect(mobile).toMatch(/padding-top:\s*0;/);
  });

  it('CenterColumn zera o padding-top no corte de 820px', () => {
    const column = componentBlock(stylesSource, 'CenterColumn');
    const mobile = mediaBlock(column, '@media (max-width: 820px)');
    expect(mobile).toMatch(/padding-top:\s*0;/);
  });

  it('desktop não muda: os respiros da base seguem no lugar', () => {
    const main = componentBlock(stylesSource, 'Main');
    expect(main).toContain('padding: 2.4rem 2.4rem 6.4rem');
    const column = componentBlock(stylesSource, 'CenterColumn');
    expect(column).toContain('padding: 1.6rem 0 0');
  });
});
