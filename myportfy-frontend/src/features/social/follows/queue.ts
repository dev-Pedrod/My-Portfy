import { getApiErrorCode, getApiStatus } from '../../../shared/api/api-error';
import {
  sendFollowBatch,
  sendFollowBatchKeepalive,
  type FollowBatchResult,
} from './batch';
import { readStoredFollowQueue, writeStoredFollowQueue } from './storage';

/**
 * Fila de seguir em lote (#792): guarda o ESTADO DESEJADO da minha
 * relação com cada pessoa (`following` sim/não), aplica o clique na
 * hora e envia em lote para `POST /users/follows/batch` no ritmo da
 * fila (10s, 20 itens, aba escondida, pagehide, volta da rede). É o
 * mesmo desenho da fila de reações (#788), mas uma fila PRÓPRIA e
 * separada — decisão do João: persistência, bucket e reconciliação
 * próprios. Detalhes e decisões: `docs/specs/follow-queue/`.
 *
 * Persistência em localStorage (teto de 200 alvos, validade de
 * 24h); logout/expiração limpam a fila. Erro transitório (rede/5xx)
 * mantém item e tela; erro definitivo reverte só aquele alvo, em
 * silêncio (sem toast — #790); 403 EMAIL_NOT_CONFIRMED reverte o
 * lote e avisa pelo evento `email-not-confirmed` (aviso inline);
 * 401 limpa a fila. Bloquear/silenciar NÃO passam por aqui:
 * continuam imediatos nos endpoints unitários.
 */

export type FollowSummary = {
  /** Meu estado atual com o alvo, confirmado pelo servidor. */
  following: boolean;
  /** Seguidores do alvo; null quando a superfície não o tem. */
  followerCount: number | null;
};

export type PendingFollow = {
  userId: string;
  /** Username do alvo (invalidação de cache por superfície). */
  username: string;
  /** Estado final que eu quero no servidor. */
  desired: boolean;
  /** Último estado meu confirmado pelo servidor (delta e reversão). */
  base: boolean;
  at: number;
};

export type FollowQueueEvent =
  | { type: 'changed'; userId: string }
  | {
      type: 'applied';
      userId: string;
      username: string;
      summary: FollowSummary;
      superseded: boolean;
    }
  | { type: 'reverted'; userId: string; pending: PendingFollow }
  | { type: 'email-not-confirmed' };

const BATCH_SIZE = 20;
const FLUSH_DELAY_MS = 10_000;

const pending = new Map<string, PendingFollow>();
const listeners = new Set<(event: FollowQueueEvent) => void>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let flushing = false;
let initialized = false;

function emit(event: FollowQueueEvent): void {
  listeners.forEach((listener) => listener(event));
}

export function subscribeFollowQueue(
  listener: (event: FollowQueueEvent) => void,
): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getPendingFollow(userId: string): PendingFollow | undefined {
  return pending.get(userId);
}

/**
 * Clique barrado na hora (#1068): com o e-mail sabidamente não
 * confirmado, o seguir nem entra na fila — a superfície mostra
 * o aviso pelo mesmo evento que o 403 do lote já disparava.
 */
export function notifyEmailNotConfirmed(): void {
  emit({ type: 'email-not-confirmed' });
}

function persist(): void {
  writeStoredFollowQueue([...pending.values()]);
}

function scheduleFlush(): void {
  if (flushTimer || flushing) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flushFollowQueue();
  }, FLUSH_DELAY_MS);
}

/**
 * Registra a intenção do clique. `base` só vale para alvo sem item
 * pendente: quem já tem item mantém a base confirmada original.
 */ export function setDesiredFollow(
  userId: string,
  username: string,
  desired: boolean,
  base: boolean,
): void {
  initFollowQueue();
  const existing = pending.get(userId);
  const anchoredBase = existing?.base ?? base;
  if (desired === anchoredBase) {
    if (existing) {
      pending.delete(userId);
      persist();
      emit({ type: 'changed', userId });
    }
    return;
  }
  pending.set(userId, {
    userId,
    username: existing?.username ?? username,
    desired,
    base: anchoredBase,
    at: Date.now(),
  });
  persist();
  emit({ type: 'changed', userId });
  if (pending.size >= BATCH_SIZE) {
    void flushFollowQueue();
  } else {
    scheduleFlush();
  }
}

/**
 * Bloqueio é imediato e remove os follows dos dois lados no
 * servidor: o gesto pendente daquela pessoa morre junto, sem
 * esperar o flush (o lote o descartaria igual).
 */ export function discardPendingFollowByUsername(username: string): void {
  const key = username.toLowerCase();
  for (const item of pending.values()) {
    if (item.username.toLowerCase() === key) {
      pending.delete(item.userId);
      persist();
      emit({ type: 'changed', userId: item.userId });
    }
  }
}

/** Logout e expiração de sessão: a fila morre junto com a sessão. */
export function clearFollowQueue(): void {
  const removed = [...pending.values()];
  pending.clear();
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  persist();
  removed.forEach((item) => emit({ type: 'changed', userId: item.userId }));
}

/** Estado exibido: servidor + meu delta a partir da base gravada. */
export function overlayFollow(
  server: FollowSummary,
  item: PendingFollow | undefined,
): FollowSummary {
  if (!item) return server;
  const delta = (item.desired ? 1 : 0) - (item.base ? 1 : 0);
  return {
    following: item.desired,
    followerCount:
      server.followerCount === null
        ? null
        : Math.max(0, server.followerCount + delta),
  };
}

function revertItem(item: PendingFollow): void {
  const current = pending.get(item.userId);
  if (!current || current.desired !== item.desired) return;
  pending.delete(item.userId);
  persist();
  emit({ type: 'reverted', userId: item.userId, pending: item });
}

function emitApplied(
  sent: PendingFollow,
  summary: FollowSummary,
  superseded: boolean,
): void {
  emit({
    type: 'applied',
    userId: sent.userId,
    username: sent.username,
    summary,
    superseded,
  });
}

function applyResult(result: FollowBatchResult, sent: PendingFollow): void {
  const current = pending.get(result.userId);
  if (result.status === 'DISCARDED' || !result.summary) {
    // Descarte definitivo do que foi enviado; um clique mais novo
    // no mesmo alvo não é revertido — ele tenta no próximo ciclo.
    revertItem(sent);
    return;
  }
  const summary = result.summary;
  if (!current || current.desired === sent.desired) {
    pending.delete(result.userId);
    persist();
    emitApplied(sent, summary, false);
    return;
  }
  // Clique durante o voo: a resposta vira a nova base, o item fica
  // com o desired novo e a tela não é sobrescrita pela resposta.
  const next: PendingFollow = { ...current, base: summary.following };
  if (next.desired === next.base) {
    pending.delete(result.userId);
  } else {
    pending.set(result.userId, next);
  }
  persist();
  emitApplied(sent, summary, true);
  if (pending.has(result.userId)) scheduleFlush();
}

async function sendBatch(items: PendingFollow[]): Promise<void> {
  const results = await sendFollowBatch(items);
  const byId = new Map(results.map((result) => [result.userId, result]));
  for (const item of items) {
    const result = byId.get(item.userId);
    // Sem resultado, o item fica para o próximo ciclo.
    if (result) applyResult(result, item);
  }
}

function handleFlushError(error: unknown, items: PendingFollow[]): void {
  const status = getApiStatus(error);
  if (status === 401) {
    // Sessão acabou (o interceptor já tentou renovar): fila fora.
    clearFollowQueue();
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
  // Rede ou 5xx: transitório — itens e tela ficam; o próximo ciclo tenta.
  scheduleFlush();
}

export async function flushFollowQueue(): Promise<void> {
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
  sendFollowBatchKeepalive([...pending.values()].slice(0, BATCH_SIZE));
}

export function initFollowQueue(): void {
  if (initialized) return;
  initialized = true;
  for (const item of readStoredFollowQueue(Date.now())) {
    pending.set(item.userId, item);
  }
  if (pending.size > 0) scheduleFlush();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flushFollowQueue();
  });
  window.addEventListener('pagehide', flushKeepalive);
  window.addEventListener('online', () => void flushFollowQueue());
}

/** Só para testes: limpa memória, timer e persistência. */
export function resetFollowQueue(): void {
  pending.clear();
  listeners.clear();
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  flushing = false;
  writeStoredFollowQueue([]);
}
