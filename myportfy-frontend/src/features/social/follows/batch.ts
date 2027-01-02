import { api } from '../../../shared/api/client';
import type { FollowSummary, PendingFollow } from './queue';

/**
 * Transporte do lote de seguir (#792): monta o corpo do
 * `POST /users/follows/batch` (contrato da #791), normaliza a
 * resposta por item para o resumo interno e oferece a variante
 * keepalive do pagehide. Quem decide o que fazer com cada
 * resultado é a fila.
 */

export type FollowBatchResult = {
  userId: string;
  status: 'APPLIED' | 'DISCARDED';
  summary: FollowSummary | null;
};

function batchBody(items: PendingFollow[]) {
  return {
    items: items.map((item) => ({
      userId: item.userId,
      following: item.desired,
      at: item.at,
    })),
  };
}

/** Resumo autoritativo do item aplicado do lote (#791). */
function normalizeResult(raw: unknown): FollowBatchResult | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const record = raw as Record<string, unknown>;
  if (typeof record.userId !== 'string' || !record.userId) return null;
  const status = record.status === 'DISCARDED' ? 'DISCARDED' : 'APPLIED';
  if (status === 'DISCARDED') {
    return { userId: record.userId, status, summary: null };
  }
  return {
    userId: record.userId,
    status,
    summary: {
      following: record.following === true,
      followerCount:
        typeof record.followerCount === 'number' ? record.followerCount : null,
    },
  };
}

/** Envia o lote pelo cliente axios (401 ganha refresh do interceptor). */
export async function sendFollowBatch(
  items: PendingFollow[],
): Promise<FollowBatchResult[]> {
  const response = await api.post<{ results?: unknown[] }>(
    '/users/follows/batch',
    batchBody(items),
  );
  return (response.data?.results ?? [])
    .map(normalizeResult)
    .filter((result): result is FollowBatchResult => result !== null);
}

function apiBase(): string {
  return import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080';
}

/**
 * pagehide: a página está morrendo, não dá para reconciliar. O lote
 * sai com keepalive e os itens CONTINUAM na fila persistente — o
 * próximo acesso confirma (o servidor é idempotente por estado).
 */
export function sendFollowBatchKeepalive(items: PendingFollow[]): void {
  try {
    void fetch(`${apiBase()}/users/follows/batch`, {
      method: 'POST',
      credentials: 'include',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(batchBody(items)),
    }).catch(() => undefined);
  } catch {
    // Sem rede na saída: a fila persistente cobre no próximo acesso.
  }
}
