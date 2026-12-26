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

describe('perfil público — cabeçalho', () => {
  // Regressão da #394 (auditoria #734): o Header tinha
  // `position: sticky; top: 8rem` e o card de identidade cobria
  // posts e interações durante a rolagem.
  it('Header não é sticky nem tem âncora de topo', () => {
    const header = componentBlock(stylesSource, 'Header');
    expect(header).not.toMatch(/position:\s*sticky/);
    expect(header).not.toMatch(/^\s*top:/m);
  });
});
