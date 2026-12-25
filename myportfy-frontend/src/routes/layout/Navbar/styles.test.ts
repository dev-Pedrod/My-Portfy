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

/** Bloco de uma pseudo-classe dentro do trecho dado. */
function pseudoBlock(source: string, pseudo: string): string {
  const start = source.indexOf(pseudo);
  if (start < 0) throw new Error(`pseudo-classe ${pseudo} não encontrada`);
  const rest = source.slice(start);
  const end = rest.indexOf('}');
  return end < 0 ? rest : rest.slice(0, end);
}

describe('navbar — botão de perfil', () => {
  // Regressão da #447 (auditoria #734): o botão de perfil exibia o
  // anel verde grosso global de :focus-visible; a decisão do produto
  // é foto de perfil sem borda verde — foco indicado pelo fundo suave.
  it('foco do ProfileButton zera o outline e usa o fundo suave, sem o anel global', () => {
    const profileButton = componentBlock(stylesSource, 'ProfileButton');
    const focus = pseudoBlock(profileButton, '&:focus-visible');
    expect(focus).toMatch(/outline:\s*none/);
    expect(focus).toContain('mintSoft');
    expect(profileButton).not.toContain('focusRing');
  });
});
