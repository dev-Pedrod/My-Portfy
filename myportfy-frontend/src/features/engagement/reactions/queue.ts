import { getApiErrorCode, getApiStatus } from '../../../shared/api/api-error';
import { nextReactionSummary, type ReactionSummaryGroup } from '../types';
import {
  sendReactionBatch,
  sendReactionBatchKeepalive,
  type BatchResult,
} from './batch';
import { isValidReactionEmoji } from './emoji';
import { readStoredQueue, writeStoredQueue } from './storage';

/**
 * Fila de reações em lote (#788): guarda o ESTADO DESEJADO da minha
 * reação por alvo (post ou comentário), aplica o clique na hora e
 * envia em lote para `POST /posts/reactions/batch` no ritmo da fila
 * (10s, 20 itens, aba escondida, pagehide, volta da rede) — o mesmo
 * desenho estrutural do tracker de impressões, com duas diferenças:
 * reação é estado (gestos colapsam num item por alvo) e a resposta
 * volta por item para reconciliar contador e tipos.
 *
 * - Persistência em localStorage (teto de 200 alvos, validade de
 *   24h): fechar a aba não perde o gesto; no próximo acesso a fila
 *   acorda e confirma.
 * - Anti-ressurreição é do servidor (carimbo `at` por item); aqui a
 *   corrida clique × flush mantém o item com o `desired` novo
 *   quando a resposta de um voo antigo volta.
 * - Erro transitório (rede/5xx) mantém item e tela; erro definitivo
 *   reverte só aquele alvo, em silêncio. 403 EMAIL_NOT_CONFIRMED
 *   reverte o lote e avisa pelo evento `email-not-confirmed` (a
 *   superfície mostra o aviso inline). 401 limpa a fila junto com
 *   a sessão: reação pendente não vaza para outra conta.
 */

export type ReactionTargetKind = 'POST' | 'COMMENT';

export type ReactionTarget = {
  kind: ReactionTargetKind;
  /** publicId do post ou do comentário. */
  id: string;
};

export type ReactionSummary = {
  /** Meu emoji atual (canonizado pelo servidor) ou null. */
  mine: string | null;
  count: number;
  /** Resumo agrupado por emoji (#855), na ordem do servidor. */
  summary: ReactionSummaryGroup[];
};

export type PendingReaction = {
  target: ReactionTarget;
  /** Estado final que eu quero no servidor: o emoji ou null (sem reação). */
  desired: string | null;
  /** Último estado meu confirmado pelo servidor (delta e reversão). */
  base: string | null;
  at: number;
};

export type ReactionQueueEvent =
  | { type: 'changed'; target: ReactionTarget }
  | {
      type: 'applied';
      target: ReactionTarget;
      summary: ReactionSummary;
      /** true quando um clique mais novo já mudou o desired no voo. */
      superseded: boolean;
    }
  | { type: 'reverted'; target: ReactionTarget; pending: PendingReaction }
  | { type: 'email-not-confirmed' };

const BATCH_SIZE = 20;
const FLUSH_DELAY_MS = 10_000;

const pending = new Map<string, PendingReaction>();
const listeners = new Set<(event: ReactionQueueEvent) => void>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let flushing = false;
let initialized = false;

export function reactionTargetKey(target: ReactionTarget): string {
  return `${target.kind}:${target.id}`;
}

function emit(event: ReactionQueueEvent): void {
  listeners.forEach((listener) => listener(event));
}

export function subscribeReactionQueue(
  listener: (event: ReactionQueueEvent) => void,
): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getPendingReaction(
  target: ReactionTarget,
): PendingReaction | undefined {
  return pending.get(reactionTargetKey(target));
}

/**
 * Clique barrado na hora (#1068): com o e-mail sabidamente não
 * confirmado, a reação nem entra na fila — a superfície mostra
 * o aviso pelo mesmo evento que o 403 do lote já disparava.
 */
export function notifyEmailNotConfirmed(): void {
  emit({ type: 'email-not-confirmed' });
}

function persist(): void {
  writeStoredQueue([...pending.values()]);
}

function scheduleFlush(): void {
  if (flushTimer || flushing) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flushReactionQueue();
  }, FLUSH_DELAY_MS);
}

/**
 * Registra a intenção do clique. `base` só vale para alvo sem item
 * pendente: quem já tem item mantém a base confirmada original.
 */
export function setDesiredReaction(
  target: ReactionTarget,
  desired: string | null,
  base: string | null,
): void {
  // Emoji inválido nem entra na fila (#854): a validação local
  // espelha o back e o gesto é ignorado em silêncio, como o
  // descarte do lote — a próxima leitura reconcilia a tela.
  if (desired !== null && !isValidReactionEmoji(desired)) return;
  initReactionQueue();
  const key = reactionTargetKey(target);
  const existing = pending.get(key);
  const anchoredBase = existing?.base ?? base;
  if (desired === anchoredBase) {
    if (existing) {
      pending.delete(key);
      persist();
      emit({ type: 'changed', target });
    }
    return;
  }
  pending.set(key, {
    target,
    desired,
    base: anchoredBase,
    at: Date.now(),
  });
  persist();
  emit({ type: 'changed', target });
  if (pending.size >= BATCH_SIZE) {
    void flushReactionQueue();
  } else {
    scheduleFlush();
  }
}

/** Logout e expiração de sessão: a fila morre junto com a sessão. */
export function clearReactionQueue(): void {
  const removed = [...pending.values()];
  pending.clear();
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  persist();
  removed.forEach((item) => emit({ type: 'changed', target: item.target }));
}

/** Estado exibido: servidor + meu delta a partir da base gravada. */
export function overlaySummary(
  server: ReactionSummary,
  item: PendingReaction | undefined,
): ReactionSummary {
  if (!item) return server;
  const count = Math.max(
    0,
    server.count + (item.desired ? 1 : 0) - (item.base ? 1 : 0),
  );
  return {
    mine: item.desired,
    count,
    summary: nextReactionSummary(
      server.summary,
      item.base,
      item.desired,
      count,
    ),
  };
}

function revertItem(item: PendingReaction): void {
  const key = reactionTargetKey(item.target);
  const current = pending.get(key);
  if (!current || current.desired !== item.desired) return;
  pending.delete(key);
  persist();
  emit({ type: 'reverted', target: item.target, pending: item });
}

function applyResult(result: BatchResult, sent: PendingReaction): void {
  const key = reactionTargetKey(result.target);
  const current = pending.get(key);
  if (result.status === 'DISCARDED' || !result.summary) {
    // Descarte definitivo do que foi enviado; um clique mais novo
    // no mesmo alvo não é revertido — ele tenta no próximo ciclo.
    revertItem(sent);
    return;
  }
  const summary = result.summary;
  if (!current || current.desired === sent.desired) {
    pending.delete(key);
    persist();
    emit({
      type: 'applied',
      target: result.target,
      summary,
      superseded: false,
    });
    return;
  }
  // Clique durante o voo: a resposta vira a nova base, o item fica
  // com o desired novo e a tela não é sobrescrita pela resposta.
  const next: PendingReaction = { ...current, base: summary.mine };
  if (next.desired === next.base) {
    pending.delete(key);
  } else {
    pending.set(key, next);
  }
  persist();
  emit({ type: 'applied', target: result.target, summary, superseded: true });
  if (pending.has(key)) scheduleFlush();
}

async function sendBatch(items: PendingReaction[]): Promise<void> {
  const results = await sendReactionBatch(items);
  const byKey = new Map(
    results.map((result) => [reactionTargetKey(result.target), result]),
  );
  for (const item of items) {
    const result = byKey.get(reactionTargetKey(item.target));
    // Sem resultado, o item fica para o próximo ciclo.
    if (result) applyResult(result, item);
  }
}

function handleFlushError(error: unknown, items: PendingReaction[]): void {
  const status = getApiStatus(error);
  if (status === 401) {
    // Sessão acabou (o interceptor já tentou renovar): fila fora.
    clearReactionQueue();
    return;
  }
  if (status === 403 && getApiErrorCode(error) === 'EMAIL_NOT_CONFIRMED') {
    items.forEach(revertItem);
    emit({ type: 'email-not-confirmed' });
    return;
  }
  if (status !== undefined && status >= 400 && status < 500) {
    // Erro definitivo do lote inteiro: reverte os itens enviados.
    items.forEach(revertItem);
    return;
  }
  // Rede ou 5xx: transitório — itens ficam, tela fica, o próximo
  // ciclo tenta de novo.
  scheduleFlush();
}

/** Envia até 20 itens agora; o restante fica para o próximo ciclo. */
export async function flushReactionQueue(): Promise<void> {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (flushing || pending.size === 0) return;
  flushing = true;
  const items = [...pending.values()].slice(0, BATCH_SIZE);
  try {
    await sendBatch(items);
  } catch (error) {
    handleFlushError(error, items);
  } finally {
    flushing = false;
    if (pending.size > 0) scheduleFlush();
  }
}

function flushKeepalive(): void {
  if (pending.size === 0) return;
  sendReactionBatchKeepalive([...pending.values()].slice(0, BATCH_SIZE));
}

/** Acorda a fila: lê o persistido e registra os gatilhos de flush. */
export function initReactionQueue(): void {
  if (initialized) return;
  initialized = true;
  for (const item of readStoredQueue(Date.now())) {
    pending.set(reactionTargetKey(item.target), item);
  }
  if (pending.size > 0) scheduleFlush();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flushReactionQueue();
  });
  window.addEventListener('pagehide', flushKeepalive);
  window.addEventListener('online', () => void flushReactionQueue());
}

/** Só para testes: limpa memória, timer e persistência. */
export function resetReactionQueue(): void {
  pending.clear();
  listeners.clear();
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  flushing = false;
  writeStoredQueue([]);
}
