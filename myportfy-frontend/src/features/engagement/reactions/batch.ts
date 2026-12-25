import { api } from '../../../shared/api/client';
import type { ReactionType } from '../types';
import type { PendingReaction, ReactionSummary, ReactionTarget } from './queue';

/**
 * Transporte do lote de reações (#788): monta o corpo do
 * `POST /posts/reactions/batch`, normaliza a resposta por item para
 * o resumo interno e oferece a variante keepalive do pagehide.
 * Quem decide o que fazer com cada resultado é a fila.
 */

export type BatchResult = {
  target: ReactionTarget;
  status: 'APPLIED' | 'DISCARDED';
  summary: ReactionSummary | null;
};

function isReactionType(value: unknown): value is ReactionType {
  return (
    value === 'LIKE' ||
    value === 'LIGHTNING' ||
    value === 'CLAP' ||
    value === 'IDEA' ||
    value === 'FUNNY'
  );
}

function batchBody(items: PendingReaction[]) {
  return {
    items: items.map((item) => ({
      target: item.target.kind,
      id: item.target.id,
      type: item.desired,
      at: item.at,
    })),
  };
}

/** Resumo autoritativo do item: mesmo formato do PUT unitário. */
function normalizeResult(raw: unknown): BatchResult | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const record = raw as Record<string, unknown>;
  const kind = record.target === 'COMMENT' ? 'COMMENT' : 'POST';
  const id =
    (typeof record.id === 'string' && record.id) ||
    (typeof record.postPublicId === 'string' && record.postPublicId) ||
    (typeof record.commentPublicId === 'string' && record.commentPublicId) ||
    null;
  if (!id) return null;
  const status = record.status === 'DISCARDED' ? 'DISCARDED' : 'APPLIED';
  if (status === 'DISCARDED') {
    return { target: { kind, id }, status, summary: null };
  }
  const listed = Array.isArray(record.reactionTypes)
    ? record.reactionTypes.filter(isReactionType)
    : Array.isArray(record.reactions)
      ? record.reactions
          .map((entry) =>
            typeof entry === 'object' && entry !== null
              ? (entry as Record<string, unknown>).type
              : null,
          )
          .filter(isReactionType)
      : [];
  const counted = Array.isArray(record.reactions)
    ? record.reactions.reduce((total, entry) => {
        const count =
          typeof entry === 'object' && entry !== null
            ? (entry as Record<string, unknown>).count
            : null;
        return total + (typeof count === 'number' ? count : 0);
      }, 0)
    : null;
  const type = isReactionType(record.type) ? record.type : null;
  const mineField = isReactionType(record.myReactionType)
    ? record.myReactionType
    : isReactionType(record.myReaction)
      ? record.myReaction
      : null;
  // Sem `reactedByMe`, o `type` do resumo do lote é o meu tipo
  // atual (null quando não tenho reação) — mesmo contrato do PUT.
  const mine = mineField ?? (record.reactedByMe === false ? null : type);
  return {
    target: { kind, id },
    status,
    summary: {
      mine,
      count:
        typeof record.reactionCount === 'number'
          ? record.reactionCount
          : (counted ?? 0),
      types: listed,
    },
  };
}

/** Envia o lote pelo cliente axios (401 ganha refresh do interceptor). */
export async function sendReactionBatch(
  items: PendingReaction[],
): Promise<BatchResult[]> {
  const response = await api.post<{ results?: unknown[] }>(
    '/posts/reactions/batch',
    batchBody(items),
  );
  return (response.data?.results ?? [])
    .map(normalizeResult)
    .filter((result): result is BatchResult => result !== null);
}

function apiBase(): string {
  return import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080';
}

/**
 * pagehide: a página está morrendo, não dá para reconciliar. O lote
 * sai com keepalive e os itens CONTINUAM na fila persistente — o
 * próximo acesso confirma (o servidor é idempotente por estado).
 */
export function sendReactionBatchKeepalive(items: PendingReaction[]): void {
  try {
    void fetch(`${apiBase()}/posts/reactions/batch`, {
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
