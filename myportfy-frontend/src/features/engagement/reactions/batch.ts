import { api } from '../../../shared/api/client';
import type { ReactionSummaryGroup } from '../types';
import { isValidReactionEmoji } from './emoji';
import type { PendingReaction, ReactionSummary, ReactionTarget } from './queue';

/**
 * Transporte do lote de reações (#788): monta o corpo do
 * `POST /posts/reactions/batch`, normaliza a resposta por item para
 * o resumo interno e oferece a variante keepalive do pagehide.
 * Quem decide o que fazer com cada resultado é a fila.
 *
 * Desde a #855 o `type` do pedido e da resposta é o próprio emoji
 * (o grafema canonizado pelo servidor) e o resumo do alvo vem
 * agrupado em `reactionSummary` (emoji + contagem, contagem desc).
 */

export type BatchResult = {
  target: ReactionTarget;
  status: 'APPLIED' | 'DISCARDED';
  summary: ReactionSummary | null;
};

function isSummaryGroup(value: unknown): value is ReactionSummaryGroup {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    isValidReactionEmoji(record.emoji) &&
    typeof record.count === 'number' &&
    record.count > 0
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

/** Resumo autoritativo do item aplicado do lote (#787). */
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
  const summary = Array.isArray(record.reactionSummary)
    ? record.reactionSummary.filter(isSummaryGroup)
    : [];
  const counted = summary.reduce((total, group) => total + group.count, 0);
  // O `type` do item aplicado é o meu emoji atual (null quando não
  // tenho reação) — mesmo contrato das leituras.
  const mine = isValidReactionEmoji(record.type) ? record.type : null;
  return {
    target: { kind, id },
    status,
    summary: {
      mine,
      count:
        typeof record.reactionCount === 'number'
          ? record.reactionCount
          : counted,
      summary,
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
