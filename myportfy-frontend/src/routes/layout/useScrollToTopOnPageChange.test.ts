import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  pageScrollKey,
  useScrollToTopOnPageChange,
} from './useScrollToTopOnPageChange';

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

  // Regressão da #1069: trocar de aba no próprio perfil (inclusive
  // pelo atalho /profile, que redireciona para a aba) não é troca
  // de página — a chave do grupo é a mesma e a rolagem se mantém.
  it('navegar dentro do grupo do próprio perfil não rola (#1069)', async () => {
    const { rerender } = renderHook(
      ({ pathname }: { pathname: string }) =>
        useScrollToTopOnPageChange(pageScrollKey(pathname, 'joao')),
      { initialProps: { pathname: '/u/joao' } },
    );
    await nextFrame();
    scrollTo.mockClear();

    rerender({ pathname: '/profile' });
    rerender({ pathname: '/u/joao' });
    rerender({ pathname: '/settings' });
    rerender({ pathname: '/u/joao' });
    await nextFrame();

    expect(scrollTo).not.toHaveBeenCalled();
  });

  // A outra metade da #1069: sair do feed para a aba do próprio
  // perfil É troca de página (abre no topo, #841), e o
  // redirecionamento do atalho não pode disparar um segundo reset.
  it('chegar ao grupo do perfil vindo de outra página rola uma vez só (#1069)', async () => {
    const { rerender } = renderHook(
      ({ pathname }: { pathname: string }) =>
        useScrollToTopOnPageChange(pageScrollKey(pathname, 'joao')),
      { initialProps: { pathname: '/feed' } },
    );
    await nextFrame();
    scrollTo.mockClear();

    rerender({ pathname: '/settings' });
    await nextFrame();
    expect(scrollTo).toHaveBeenCalledTimes(1);
    scrollTo.mockClear();

    rerender({ pathname: '/u/joao' });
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

describe('pageScrollKey (#1069)', () => {
  it('o perfil é uma página por username; outro perfil é outra página', () => {
    expect(pageScrollKey('/u/joao', 'joao')).toBe(
      pageScrollKey('/u/joao', 'maria'),
    );
    expect(pageScrollKey('/u/joao', 'joao')).not.toBe(
      pageScrollKey('/u/maria', 'joao'),
    );
  });

  it('os atalhos /profile e /settings pertencem ao grupo do próprio perfil', () => {
    expect(pageScrollKey('/profile', 'joao')).toBe(
      pageScrollKey('/u/joao', 'joao'),
    );
    expect(pageScrollKey('/settings', 'joao')).toBe(
      pageScrollKey('/u/joao', 'joao'),
    );
    // ...e não ao grupo do perfil de outra pessoa.
    expect(pageScrollKey('/settings', 'joao')).not.toBe(
      pageScrollKey('/u/maria', 'joao'),
    );
  });

  it('sem o username da sessão, os atalhos valem por si mesmos', () => {
    expect(pageScrollKey('/profile', null)).toBe('/profile');
    expect(pageScrollKey('/settings', undefined)).toBe('/settings');
  });

  it('as demais páginas seguem pelo pathname', () => {
    expect(pageScrollKey('/feed', 'joao')).toBe('/feed');
    expect(pageScrollKey('/post/abc', 'joao')).toBe('/post/abc');
    expect(pageScrollKey('/p/joao', 'joao')).toBe('/p/joao');
    expect(pageScrollKey('/u/joao/posts', 'joao')).toBe('/u/joao/posts');
  });
});
