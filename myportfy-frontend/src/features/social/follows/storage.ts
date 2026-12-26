import type { PendingFollow } from './queue';

/**
 * Persistência da fila de seguir (#792): localStorage com teto de
 * 200 alvos e validade de 24h — seguir é estado, não evento, e
 * gesto velho demais não deve ser aplicado dias depois. Chave
 * própria: a fila de seguir é separada da de reações por decisão
 * do João. Leitura tolerante a lixo: qualquer formato inesperado
 * vira fila vazia.
 */

export const FOLLOW_QUEUE_KEY = 'myportfy:follow-queue:v1';
const QUEUE_CAP = 200;
const QUEUE_TTL_MS = 24 * 60 * 60 * 1_000;

export function readStoredFollowQueue(now: number): PendingFollow[] {
  try {
    const raw = localStorage.getItem(FOLLOW_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PendingFollow[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        typeof item?.userId === 'string' &&
        typeof item?.username === 'string' &&
        typeof item?.desired === 'boolean' &&
        typeof item?.base === 'boolean' &&
        typeof item.at === 'number' &&
        now - item.at <= QUEUE_TTL_MS,
    );
  } catch {
    return [];
  }
}

export function writeStoredFollowQueue(items: PendingFollow[]): void {
  try {
    if (items.length === 0) {
      localStorage.removeItem(FOLLOW_QUEUE_KEY);
    } else {
      localStorage.setItem(
        FOLLOW_QUEUE_KEY,
        JSON.stringify(items.slice(-QUEUE_CAP)),
      );
    }
  } catch {
    // Sem armazenamento disponível, a fila é só em memória.
  }
}
