import { describe, expect, it } from 'vitest';

import { isBiographyWithinRules, nextBiographyValue } from './profile-form';

describe('regras da biografia (#1045)', () => {
  it('aceita texto simples, vazio e os tetos exatos', () => {
    expect(isBiographyWithinRules('')).toBe(true);
    expect(isBiographyWithinRules('Bio curta')).toBe(true);
    expect(isBiographyWithinRules('a'.repeat(255))).toBe(true);
    // 3 quebras = 4 linhas, com 1 linha em branco no meio.
    expect(isBiographyWithinRules('um\n\ndois\ntrês')).toBe(true);
  });

  it('recusa acima de 255 caracteres', () => {
    expect(isBiographyWithinRules('a'.repeat(256))).toBe(false);
  });

  it('recusa a quarta quebra de linha', () => {
    expect(isBiographyWithinRules('um\ndois\ntrês\nquatro\ncinco')).toBe(false);
  });

  it('recusa duas linhas em branco seguidas', () => {
    expect(isBiographyWithinRules('um\n\n\ndois')).toBe(false);
    expect(isBiographyWithinRules('um\n\ndois')).toBe(true);
  });

  it('nextBiographyValue segura o último valor válido', () => {
    const atual = 'um\ndois';
    expect(nextBiographyValue(atual, 'um\ndois\ntrês')).toBe('um\ndois\ntrês');
    expect(nextBiographyValue(atual, 'um\n\n\ndois')).toBe(atual);
    expect(nextBiographyValue(atual, 'a'.repeat(256))).toBe(atual);
  });
});
