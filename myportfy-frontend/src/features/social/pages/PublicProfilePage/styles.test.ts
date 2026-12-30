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

  // #1107: o botão de opções mora no canto superior direito do
  // cartão — o Header precisa ser a referência de posição dele.
  it('Header é relativo para ancorar o canto das opções (#1107)', () => {
    const header = componentBlock(stylesSource, 'Header');
    expect(header).toMatch(/position:\s*relative/);
    const corner = componentBlock(stylesSource, 'OptionsCorner');
    expect(corner).toMatch(/position:\s*absolute/);
    expect(corner).toMatch(/top:\s*1\.2rem/);
    expect(corner).toMatch(/right:\s*1\.2rem/);
  });

  // #1107: Seguir/Ver portfólio alinhados à esquerda na própria
  // linha — nada de empurrar as ações para a direita.
  it('Actions não empurra os botões para a direita (#1107)', () => {
    const actions = componentBlock(stylesSource, 'Actions');
    expect(actions).not.toMatch(/margin-left:\s*auto/);
  });

  // Regressão da #1045 no desenho da #1107: os contadores ficam
  // na coluna ao lado da foto e nunca quebram para baixo dela —
  // a linha é nowrap e o nome desceu para 2rem/1.7rem.
  it('contadores em linha única ao lado da foto (#1107/#1045)', () => {
    const counters = componentBlock(stylesSource, 'Counters');
    expect(counters).toMatch(/flex-wrap:\s*nowrap/);
    const identity = componentBlock(stylesSource, 'Identity');
    expect(identity).toMatch(/font-size:\s*2rem/);
    expect(identity).toMatch(/font-size:\s*1\.7rem/);
  });
});
