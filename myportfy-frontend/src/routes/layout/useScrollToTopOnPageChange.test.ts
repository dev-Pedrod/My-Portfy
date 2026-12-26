import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useScrollToTopOnPageChange } from './useScrollToTopOnPageChange';

/** A ida ao topo acontece no próximo frame: espera ele chegar. */
async function nextFrame() {
  await act(async () => {
    await new Promise((resolve) => requestAnimationFrame(resolve));
  });
}

describe('useScrollToTopOnPageChange (#841)', () => {
  const scrollTo = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    // O jsdom não implementa a rolagem: o espião registra as idas
    // ao topo no lugar da janela.
    window.scrollTo = scrollTo as never;
  });

  it('monta no topo, com salto instantâneo, e desliga a restauração automática', async () => {
    renderHook(() => useScrollToTopOnPageChange('/feed'));
    await nextFrame();

    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'instant' });
    expect(window.history.scrollRestoration).toBe('manual');
  });

  it('trocar de página volta ao topo', async () => {
    const { rerender } = renderHook(
      ({ pathname }: { pathname: string }) =>
        useScrollToTopOnPageChange(pathname),
      { initialProps: { pathname: '/feed' } },
    );
    await nextFrame();
    scrollTo.mockClear();

    rerender({ pathname: '/u/joao' });
    await nextFrame();

    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'instant' });
  });

  it('mesma página de novo não rola: é o caso do modal abrindo e fechando sobre o fundo', async () => {
    const { rerender } = renderHook(
      ({ pathname }: { pathname: string }) =>
        useScrollToTopOnPageChange(pathname),
      { initialProps: { pathname: '/feed' } },
    );
    await nextFrame();
    scrollTo.mockClear();

    // Abrir o /post/:id e fechar devolve a mesma página de fundo
    // (/feed): nenhum salto, a rolagem do feed se preserva.
    rerender({ pathname: '/feed' });
    rerender({ pathname: '/feed' });
    await nextFrame();

    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('duas trocas no mesmo frame viram uma ida ao topo só, na página final', async () => {
    const { rerender } = renderHook(
      ({ pathname }: { pathname: string }) =>
        useScrollToTopOnPageChange(pathname),
      { initialProps: { pathname: '/feed' } },
    );

    rerender({ pathname: '/busca' });
    rerender({ pathname: '/u/joao' });
    await nextFrame();

    expect(scrollTo).toHaveBeenCalledTimes(1);
  });
});
