import { describe, expect, it } from 'vitest';

import authLayoutStyles from './styles.ts?raw';

/**
 * As manchas do cadastro são uma camada posicionada atrás do
 * conteúdo (#681): sem camada própria, o Split (não-posicionado)
 * pintava abaixo delas e a tinta translúcida cobria o cartão. As
 * manchas moram nestes estilos desde a #594 (o login usa a mesma
 * camada), então é daqui que o teste as confere.
 */
function splitBlock(source: string): string {
  const match = source.match(/export const Split = styled\.div`([\s\S]*?)`;/);
  return match?.[1] ?? '';
}

describe('auth layout layers (#681)', () => {
  it('o conteúdo fica numa camada acima das manchas', () => {
    const split = splitBlock(authLayoutStyles);
    expect(split).toContain('position: relative');
    expect(split).toContain('z-index: 1');
  });

  it('as manchas seguem posicionadas atrás, sem eventos de ponteiro', () => {
    expect(authLayoutStyles).toContain('position: fixed');
    expect(authLayoutStyles).toContain('z-index: 0');
    expect(authLayoutStyles).toContain('pointer-events: none');
  });
});
