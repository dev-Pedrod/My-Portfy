import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  flushImpressions,
  markPostViewed,
  resetImpressionTracker,
} from './tracker';

const QUEUE_KEY = 'myportfy:impression-queue';

function fetchCalls(): Array<{ url: string; body: { postIds: string[] } }> {
  return (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls.map(
    (call) => ({
      url: String(call[0]),
      body: JSON.parse(String(call[1].body)) as { postIds: string[] },
    }),
  );
}

describe('impression tracker', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    resetImpressionTracker();
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, status: 200 });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('deduplica o mesmo post na sessão', async () => {
    markPostViewed('a');
    markPostViewed('a');
    markPostViewed('b');
    flushImpressions();
    await vi.runAllTimersAsync();
    expect(fetchCalls()).toHaveLength(1);
    expect(fetchCalls()[0].body.postIds).toEqual(['a', 'b']);
  });

  it('envia ao completar o lote de 20', async () => {
    for (let i = 0; i < 20; i += 1) markPostViewed(`p-${i}`);
    await vi.runAllTimersAsync();
    expect(fetchCalls()).toHaveLength(1);
    expect(fetchCalls()[0].body.postIds).toHaveLength(20);
  });

  it('envia por tempo (15s) sem lote completo', async () => {
    markPostViewed('a');
    expect(fetchCalls()).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(fetchCalls()).toHaveLength(1);
    expect(fetchCalls()[0].url).toContain('/posts/impressions');
  });

  it('falha de rede persiste na fila local', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline'));
    markPostViewed('a');
    flushImpressions();
    await vi.runAllTimersAsync();
    const queue = JSON.parse(localStorage.getItem(QUEUE_KEY) ?? '[]') as Array<{
      id: string;
    }>;
    expect(queue.map((entry) => entry.id)).toEqual(['a']);
  });

  it('sucesso remove da fila persistente', async () => {
    localStorage.setItem(
      QUEUE_KEY,
      JSON.stringify([{ id: 'antigo', at: Date.now() }]),
    );
    // Módulo novo = próximo acesso: a inicialização lê a fila salva.
    vi.resetModules();
    const fresh = await import('./tracker');
    fresh.markPostViewed('novo');
    fresh.flushImpressions();
    await vi.runAllTimersAsync();
    expect(localStorage.getItem(QUEUE_KEY)).toBeNull();
    expect(fetchCalls()[0].body.postIds).toEqual(
      expect.arrayContaining(['antigo', 'novo']),
    );
  });

  it('descarta da fila o que passou da validade de 7 dias', async () => {
    const eightDaysAgo = Date.now() - 8 * 24 * 60 * 60 * 1_000;
    localStorage.setItem(
      QUEUE_KEY,
      JSON.stringify([{ id: 'velho', at: eightDaysAgo }]),
    );
    vi.resetModules();
    const fresh = await import('./tracker');
    fresh.markPostViewed('novo');
    fresh.flushImpressions();
    await vi.runAllTimersAsync();
    expect(fetchCalls()[0].body.postIds).toEqual(['novo']);
  });
});
