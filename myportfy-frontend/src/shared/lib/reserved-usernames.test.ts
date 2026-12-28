import { describe, expect, it } from 'vitest';

import { isReservedUsername } from './reserved-usernames';

describe('isReservedUsername', () => {
  it('reconhece os reservados antigos do produto', () => {
    expect(isReservedUsername('feed')).toBe(true);
    expect(isReservedUsername('Settings')).toBe(true);
    expect(isReservedUsername(' termos ')).toBe(true);
  });

  it('não reserva nome de usuário comum', () => {
    expect(isReservedUsername('maria.clara')).toBe(false);
    expect(isReservedUsername('forgotten')).toBe(false);
  });

  // #962: rotas reais que faltavam no espelho — o segmento solto
  // caía no redirect legado e tentava virar portfólio em /p/.
  it('reserva as rotas achadas na varredura da #962', () => {
    expect(isReservedUsername('forgot')).toBe(true);
    expect(isReservedUsername('test')).toBe(true);
    expect(isReservedUsername('reativar-conta')).toBe(true);
    expect(isReservedUsername('reset-password')).toBe(true);
  });

  it('reserva os prefixos das rotas com nome, só do espelho', () => {
    expect(isReservedUsername('p')).toBe(true);
    expect(isReservedUsername('u')).toBe(true);
  });
});
