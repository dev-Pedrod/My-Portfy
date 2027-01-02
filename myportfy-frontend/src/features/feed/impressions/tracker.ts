import { refreshSession } from '../../../shared/api/client';

/**
 * Fila de impressões do feed (#622): recebe os publicIds dos posts
 * efetivamente exibidos na tela, agrega em lote e envia para
 * `POST /posts/impressions` sem nunca travar a interface.
 *
 * - Dedupe de sessão em memória (a garantia final é do servidor,
 *   idempotente por pessoa/post; aqui é só economia de tráfego).
 * - Lote de 20 itens ou 15 segundos, o que vier primeiro; flush em
 *   `visibilitychange` (aba escondida) e `pagehide`.
 * - O que não sai (sem rede, página fechando) persiste numa fila
 *   pequena em localStorage (teto de 200 ids, validade de 7 dias) e
 *   é descarregado no próximo acesso; falha descarta após uma nova
 *   tentativa, sem tempestade de retry.
 */

const SESSION_CAP = 2_000;
const BATCH_SIZE = 20;
const FLUSH_DELAY_MS = 15_000;
const QUEUE_KEY = 'myportfy:impression-queue';
const QUEUE_CAP = 200;
const QUEUE_TTL_MS = 7 * 24 * 60 * 60 * 1_000;

type QueueEntry = { id: string; at: number };

const seen = new Set<string>();
let pending: string[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let initialized = false;

function apiBase(): string {
  return import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080';
}

function readQueue(now: number): QueueEntry[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as QueueEntry[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry) =>
        typeof entry?.id === 'string' && now - entry.at <= QUEUE_TTL_MS,
    );
  } catch {
    return [];
  }
}

function writeQueue(entries: QueueEntry[]): void {
  try {
    if (entries.length === 0) {
      localStorage.removeItem(QUEUE_KEY);
    } else {
      localStorage.setItem(
        QUEUE_KEY,
        JSON.stringify(entries.slice(-QUEUE_CAP)),
      );
    }
  } catch {
    // Sem armazenamento disponível, a fila é só em memória.
  }
}

function persist(ids: string[]): void {
  const now = Date.now();
  const queue = readQueue(now);
  const known = new Set(queue.map((entry) => entry.id));
  for (const id of ids) {
    if (!known.has(id)) queue.push({ id, at: now });
  }
  writeQueue(queue);
}

function unpersist(ids: string[]): void {
  const drop = new Set(ids);
  writeQueue(readQueue(Date.now()).filter((entry) => !drop.has(entry.id)));
}

async function postBatch(ids: string[]): Promise<boolean> {
  const send = () =>
    fetch(`${apiBase()}/posts/impressions`, {
      method: 'POST',
      credentials: 'include',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ postIds: ids }),
    });
  try {
    let response = await send();
    if (response.status === 401) {
      // Access expirado: renova uma vez pelo refresh, como o cliente axios.
      await refreshSession().catch(() => undefined);
      response = await send();
    }
    return response.ok;
  } catch {
    return false;
  }
}

function beaconBatch(ids: string[]): boolean {
  try {
    const body = new Blob([JSON.stringify({ postIds: ids })], {
      type: 'application/json',
    });
    return navigator.sendBeacon(`${apiBase()}/posts/impressions`, body);
  } catch {
    return false;
  }
}

/** Envia os ids agora; o que falhar volta para a fila persistente. */
export function flushImpressions(useBeacon = false): void {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (pending.length === 0) return;
  const batch = pending.slice(0, BATCH_SIZE);
  pending = pending.slice(BATCH_SIZE);
  if (pending.length > 0) scheduleFlush();
  if (useBeacon && beaconBatch(batch)) {
    unpersist(batch);
    return;
  }
  void postBatch(batch).then((ok) => {
    if (ok) {
      unpersist(batch);
    } else {
      persist(batch);
    }
  });
}

function scheduleFlush(): void {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    flushImpressions();
  }, FLUSH_DELAY_MS);
}

/** Registra um post como visto na sessão e o enfileira para o lote. */
export function markPostViewed(publicId: string): void {
  init();
  if (seen.has(publicId)) return;
  seen.add(publicId);
  if (seen.size > SESSION_CAP) {
    // Esquece os mais antigos: o teto é economia de memória, e o
    // servidor continua idempotente se algo for reenviado.
    const oldest = seen.values().next().value;
    if (oldest !== undefined) seen.delete(oldest);
  }
  pending.push(publicId);
  if (pending.length >= BATCH_SIZE) {
    flushImpressions();
  } else {
    scheduleFlush();
  }
}

/** Só para testes: limpa o estado em memória do tracker. */
export function resetImpressionTracker(): void {
  seen.clear();
  pending = [];
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
}

function init(): void {
  if (initialized) return;
  initialized = true;
  // Descarga a fila que ficou do acesso anterior (post atrasado é
  // aceito pelo servidor, que é idempotente).
  const queued = readQueue(Date.now()).map((entry) => entry.id);
  for (const id of queued) {
    if (!seen.has(id)) {
      seen.add(id);
      pending.push(id);
    }
  }
  if (pending.length > 0) scheduleFlush();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushImpressions();
  });
  window.addEventListener('pagehide', () => flushImpressions(true));
}
