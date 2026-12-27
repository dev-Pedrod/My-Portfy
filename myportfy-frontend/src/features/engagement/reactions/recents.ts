import { useSyncExternalStore } from 'react';

import { CLASSIC_REACTIONS } from '../types';
import { isValidReactionEmoji } from './emoji';

/**
 * Recentes do picker (#854): os emojis que a pessoa mais
 * recentemente usou para reagir, em estado local do cliente
 * (`localStorage`, teto de 24, mais recente primeiro) — o back não
 * guarda preferência de picker (modelagem da #855). Uma lista só,
 * duas superfícies: a bandeja de acesso rápido do botão de reação
 * e a seção Recentes do picker leem daqui.
 */

export const REACTION_RECENTS_KEY = 'myportfy:reaction-recents:v1';
const RECENTS_CAP = 24;
/** Posições da bandeja de acesso rápido (o "+" é a posição extra). */
export const TRAY_SIZE = 5;

let cached: string[] | null = null;
const listeners = new Set<() => void>();

function load(): string[] {
  try {
    const raw = localStorage.getItem(REACTION_RECENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const valid = parsed.filter(isValidReactionEmoji);
    return [...new Set(valid)].slice(0, RECENTS_CAP);
  } catch {
    return [];
  }
}

export function readRecentEmojis(): string[] {
  cached ??= load();
  return cached;
}

export function rememberRecentEmoji(emoji: string): void {
  if (!isValidReactionEmoji(emoji)) return;
  const next = [emoji, ...readRecentEmojis().filter((item) => item !== emoji)];
  cached = next.slice(0, RECENTS_CAP);
  try {
    localStorage.setItem(REACTION_RECENTS_KEY, JSON.stringify(cached));
  } catch {
    // Sem armazenamento disponível, os recentes vivem em memória.
  }
  listeners.forEach((listener) => listener());
}

function subscribeRecentEmojis(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Recentes reativos: a bandeja e o picker repintam ao reagir. */
export function useRecentEmojis(): string[] {
  return useSyncExternalStore(
    subscribeRecentEmojis,
    readRecentEmojis,
    readRecentEmojis,
  );
}

/**
 * Composição da bandeja: recentes primeiro (mais recente primeiro,
 * sem repetir) e os clássicos preenchendo as posições que faltam
 * até `TRAY_SIZE`. Quem nunca reagiu vê os 5 clássicos, como antes.
 */
export function trayEmojis(recents: string[]): string[] {
  const tray: string[] = [];
  for (const emoji of [...recents, ...CLASSIC_REACTIONS.map((c) => c.emoji)]) {
    if (tray.length >= TRAY_SIZE) break;
    if (!tray.includes(emoji)) tray.push(emoji);
  }
  return tray;
}

/** Só para testes: limpa memória e persistência dos recentes. */
export function resetRecentEmojis(): void {
  cached = null;
  try {
    localStorage.removeItem(REACTION_RECENTS_KEY);
  } catch {
    // Sem armazenamento disponível, nada a limpar.
  }
  listeners.forEach((listener) => listener());
}
