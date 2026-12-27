import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CLASSIC_REACTIONS } from '../types';
import {
  REACTION_RECENTS_KEY,
  readRecentEmojis,
  rememberRecentEmoji,
  resetRecentEmojis,
  trayEmojis,
} from './recents';

const CLASSICS = CLASSIC_REACTIONS.map((option) => option.emoji);

describe('recentes de reação (#854)', () => {
  beforeEach(() => {
    localStorage.clear();
    resetRecentEmojis();
  });

  it('sem recentes, a bandeja mostra os 5 clássicos', () => {
    expect(trayEmojis([])).toEqual(CLASSICS);
    expect(trayEmojis(readRecentEmojis())).toEqual(CLASSICS);
  });

  it('recente entra na frente, sem duplicar, e os clássicos preenchem', () => {
    rememberRecentEmoji('🔥');
    rememberRecentEmoji('👏');
    expect(readRecentEmojis()).toEqual(['👏', '🔥']);
    // Bandeja de 5: recentes primeiro, clássicos completam sem
    // repetir o que já está nos recentes.
    expect(trayEmojis(readRecentEmojis())).toEqual([
      '👏',
      '🔥',
      '❤️',
      '⚡',
      '💡',
    ]);
  });

  it('reagir de novo com o mesmo emoji só o traz para a frente', () => {
    rememberRecentEmoji('🔥');
    rememberRecentEmoji('🚀');
    rememberRecentEmoji('🔥');
    expect(readRecentEmojis()).toEqual(['🔥', '🚀']);
  });

  it('guarda no máximo 24 recentes', () => {
    const extras = [
      '🔥',
      '🚀',
      '🎉',
      '🙏',
      '🤣',
      '😍',
      '🔝',
      '💯',
      '🎯',
      '🍕',
      '⚽',
      '🎸',
      '📚',
      '💻',
      '☕',
      '🌟',
      '🍀',
      '🦄',
      '🐶',
      '🌈',
      '🍩',
      '🎁',
      '🏆',
      '🚲',
      '✈️',
      '🏖️',
      '🎬',
      '📸',
      '🎨',
      '🧠',
    ];
    for (const emoji of extras) rememberRecentEmoji(emoji);
    expect(readRecentEmojis()).toHaveLength(24);
    expect(readRecentEmojis()[0]).toBe('🧠');
  });

  it('emoji inválido não entra nos recentes', () => {
    rememberRecentEmoji('não é emoji');
    rememberRecentEmoji('❤️❤️');
    expect(readRecentEmojis()).toEqual([]);
  });

  it('conteúdo corrompido no localStorage volta como lista vazia', async () => {
    localStorage.setItem(REACTION_RECENTS_KEY, '{"ops":true}');
    vi.resetModules();
    const fresh = await import('./recents');
    expect(fresh.readRecentEmojis()).toEqual([]);
  });

  it('lista persistida com item inválido descarta só o inválido', async () => {
    localStorage.setItem(
      REACTION_RECENTS_KEY,
      JSON.stringify(['🔥', 'LIKE', '🚀']),
    );
    vi.resetModules();
    const fresh = await import('./recents');
    expect(fresh.readRecentEmojis()).toEqual(['🔥', '🚀']);
  });
});
