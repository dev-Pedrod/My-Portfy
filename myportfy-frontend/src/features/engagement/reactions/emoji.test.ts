import { describe, expect, it } from 'vitest';

import { countGraphemes, isValidReactionEmoji } from './emoji';

describe('isValidReactionEmoji (#854)', () => {
  it('aceita os 5 clássicos e emojis fora deles', () => {
    for (const emoji of ['❤️', '⚡', '👏', '💡', '😂', '🔥', '🚀', '🎉']) {
      expect(isValidReactionEmoji(emoji)).toBe(true);
    }
  });

  it('aceita sequência com modificador, bandeira e ZWJ', () => {
    expect(isValidReactionEmoji('👍🏽')).toBe(true);
    expect(isValidReactionEmoji('🇧🇷')).toBe(true);
    expect(isValidReactionEmoji('👨‍👩‍👧')).toBe(true);
    expect(isValidReactionEmoji('1️⃣')).toBe(true);
  });

  it('rejeita texto, mais de um grafema e vazio', () => {
    expect(isValidReactionEmoji('a')).toBe(false);
    expect(isValidReactionEmoji('❤️❤️')).toBe(false);
    expect(isValidReactionEmoji('❤️a')).toBe(false);
    expect(isValidReactionEmoji('')).toBe(false);
    expect(isValidReactionEmoji(null)).toBe(false);
    expect(isValidReactionEmoji(undefined)).toBe(false);
    expect(isValidReactionEmoji(42)).toBe(false);
  });

  it('rejeita grafema único acima do teto de 32 bytes UTF-8', () => {
    // Família longa por ZWJ: 1 grafema, mas estoura o teto da
    // coluna do servidor.
    const longFamily = '👨‍👩‍👧‍👦‍👨‍👩‍👧‍👦';
    expect(countGraphemes(longFamily)).toBe(1);
    expect(isValidReactionEmoji(longFamily)).toBe(false);
  });

  it('countGraphemes conta grafemas, não code units', () => {
    expect(countGraphemes('❤️')).toBe(1);
    expect(countGraphemes('🇧🇷')).toBe(1);
    expect(countGraphemes('ab')).toBe(2);
  });
});
