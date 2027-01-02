import { isValidReactionEmoji } from './emoji';
import type { PendingReaction } from './queue';

/**
 * Persistência da fila de reações (#788): localStorage com teto de
 * 200 alvos e validade de 24h — reação é estado, não evento, e
 * gesto velho demais não deve ser aplicado dias depois. Leitura
 * tolerante a lixo: qualquer formato inesperado vira fila vazia.
 * Desde a #854 o item só volta se `desired`/`base` forem emoji
 * válido ou null — item gravado com o nome do tipo antigo
 * (LIKE, CLAP...) é descartado na leitura, sem migrar formato.
 */

export const REACTION_QUEUE_KEY = 'myportfy:reaction-queue:v1';
const QUEUE_CAP = 200;
const QUEUE_TTL_MS = 24 * 60 * 60 * 1_000;

export function readStoredQueue(now: number): PendingReaction[] {
  try {
    const raw = localStorage.getItem(REACTION_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PendingReaction[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        (item?.target?.kind === 'POST' || item?.target?.kind === 'COMMENT') &&
        typeof item.target.id === 'string' &&
        typeof item.at === 'number' &&
        now - item.at <= QUEUE_TTL_MS &&
        (item.desired === null || isValidReactionEmoji(item.desired)) &&
        (item.base === null || isValidReactionEmoji(item.base)),
    );
  } catch {
    return [];
  }
}

export function writeStoredQueue(items: PendingReaction[]): void {
  try {
    if (items.length === 0) {
      localStorage.removeItem(REACTION_QUEUE_KEY);
    } else {
      localStorage.setItem(
        REACTION_QUEUE_KEY,
        JSON.stringify(items.slice(-QUEUE_CAP)),
      );
    }
  } catch {
    // Sem armazenamento disponível, a fila é só em memória.
  }
}
