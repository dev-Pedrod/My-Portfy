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

  it('rejeita tom de pele em base que não o admite (#911)', () => {
    // Coração, fogo e copyright não são Emoji_Modifier_Base: o back
    // rejeita o tom pendurado neles, e o front aceitava — o emoji
    // entrava na fila e voltava como descarte silencioso do lote.
    // Escapes explícitos: a fronteira é a sequência exata de
    // codepoints (o VS16 é invisível no literal).
    expect(isValidReactionEmoji('\u2764\uFE0F\u{1F3FD}')).toBe(false);
    expect(isValidReactionEmoji('\u{1F525}\u{1F3FD}')).toBe(false);
    expect(isValidReactionEmoji('\u00A9\u{1F3FD}')).toBe(false);
    // Tom sobre tom: o segundo modificador pendura num modificador,
    // não numa base.
    expect(isValidReactionEmoji('\u{1F44D}\u{1F3FD}\u{1F3FD}')).toBe(false);
  });

  it('aceita tom de pele em base que o admite, com ou sem VS16 (#911)', () => {
    expect(isValidReactionEmoji('\u{1F44D}\u{1F3FD}')).toBe(true);
    expect(isValidReactionEmoji('\u261D\u{1F3FD}')).toBe(true);
    expect(isValidReactionEmoji('\u261D\uFE0F\u{1F3FD}')).toBe(true);
    // Vizinhos válidos sem tom: ZWJ e bandeira seguem aceitos.
    expect(isValidReactionEmoji('\u2764\uFE0F\u200D\u{1F525}')).toBe(true);
    expect(isValidReactionEmoji('\u{1F1E7}\u{1F1F7}')).toBe(true);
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
