import { act, renderHook } from '@testing-library/react';
import type { RefObject } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  holdScrollChrome,
  resetScrollChrome,
  useScrollChrome,
  useScrollChromeHold,
  useScrollChromeSource,
} from './scrollChrome';

function stubMobile(matches: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
}

function scrollTo(y: number) {
  Object.defineProperty(window, 'scrollY', {
    value: y,
    configurable: true,
  });
  act(() => {
    window.dispatchEvent(new Event('scroll'));
  });
}

describe('useScrollChrome (#758)', () => {
  beforeEach(() => {
    resetScrollChrome();
    stubMobile(true);
    scrollToSilently(0);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function scrollToSilently(y: number) {
    Object.defineProperty(window, 'scrollY', {
      value: y,
      configurable: true,
    });
  }

  it('descer 72px esconde por completo; descer 36 é metade do caminho', () => {
    const { result } = renderHook(() => useScrollChrome());
    expect(result.current).toBe(0);
    scrollTo(36);
    expect(result.current).toBe(0.5);
    scrollTo(72);
    expect(result.current).toBe(1);
    scrollTo(400);
    expect(result.current).toBe(1);
  });

  it('subir traz de volta proporcionalmente já no primeiro movimento', () => {
    const { result } = renderHook(() => useScrollChrome());
    scrollTo(200);
    expect(result.current).toBe(1);
    scrollTo(182);
    expect(result.current).toBe(0.75);
    scrollTo(0);
    expect(result.current).toBe(0);
  });

  it('parado não mexe nas barras: o retorno é só pela rolagem', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useScrollChrome());
    scrollTo(200);
    expect(result.current).toBe(1);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(result.current).toBe(1);
  });

  it('no desktop o progresso é sempre 0', () => {
    resetScrollChrome();
    stubMobile(false);
    const { result } = renderHook(() => useScrollChrome());
    scrollTo(300);
    expect(result.current).toBe(0);
  });

  it('duas barras leem o mesmo progresso compartilhado', () => {
    const top = renderHook(() => useScrollChrome());
    const bottom = renderHook(() => useScrollChrome());
    scrollTo(36);
    expect(top.result.current).toBe(0.5);
    expect(bottom.result.current).toBe(0.5);
  });
});

/**
 * Contêiner rolável falso: a posição mora na closure e o evento é
 * disparado à mão, como o da janela nos testes da #758.
 */
function stubScroller(initial = 0) {
  const element = document.createElement('div');
  let top = initial;
  Object.defineProperty(element, 'scrollTop', {
    get: () => top,
    configurable: true,
  });
  return {
    element,
    scrollTo(y: number) {
      top = y;
      act(() => {
        element.dispatchEvent(new Event('scroll'));
      });
    },
  };
}

function setWindowYSilently(y: number) {
  Object.defineProperty(window, 'scrollY', {
    value: y,
    configurable: true,
  });
}

describe('useScrollChromeSource (#1156)', () => {
  beforeEach(() => {
    resetScrollChrome();
    stubMobile(true);
    setWindowYSilently(0);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function mountSource(element: HTMLElement) {
    const ref: RefObject<HTMLElement | null> = { current: element };
    return renderHook(() => useScrollChromeSource(ref));
  }

  it('contêiner interno dirige o mesmo progresso: descer esconde, subir traz de volta', () => {
    const scroller = stubScroller();
    mountSource(scroller.element);
    const { result } = renderHook(() => useScrollChrome());
    expect(result.current).toBe(0);
    scroller.scrollTo(36);
    expect(result.current).toBe(0.5);
    scroller.scrollTo(72);
    expect(result.current).toBe(1);
    scroller.scrollTo(54);
    expect(result.current).toBe(0.75);
    scroller.scrollTo(0);
    expect(result.current).toBe(0);
  });

  it('janela e contêiner somam no mesmo progresso compartilhado', () => {
    const scroller = stubScroller();
    mountSource(scroller.element);
    const { result } = renderHook(() => useScrollChrome());
    scrollTo(36);
    expect(result.current).toBe(0.5);
    scroller.scrollTo(36);
    expect(result.current).toBe(1);
  });

  it('parado no contêiner, nada volta: o retorno é só pela rolagem para cima', () => {
    vi.useFakeTimers();
    const scroller = stubScroller();
    mountSource(scroller.element);
    const { result } = renderHook(() => useScrollChrome());
    scroller.scrollTo(200);
    expect(result.current).toBe(1);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(result.current).toBe(1);
  });

  it('no desktop o contêiner também não mexe nas barras', () => {
    resetScrollChrome();
    stubMobile(false);
    const scroller = stubScroller();
    mountSource(scroller.element);
    const { result } = renderHook(() => useScrollChrome());
    scroller.scrollTo(300);
    expect(result.current).toBe(0);
  });

  it('abrir já rolado não fabrica deslocamento: a fonte nasce na posição atual', () => {
    const scroller = stubScroller(400);
    mountSource(scroller.element);
    const { result } = renderHook(() => useScrollChrome());
    scroller.scrollTo(436);
    expect(result.current).toBe(0.5);
  });

  it('ao desregistrar com a janela no topo, as barras voltam e o contêiner não dirige mais', () => {
    const scroller = stubScroller();
    const source = mountSource(scroller.element);
    const { result } = renderHook(() => useScrollChrome());
    scroller.scrollTo(200);
    expect(result.current).toBe(1);
    source.unmount();
    expect(result.current).toBe(0);
    scroller.scrollTo(400);
    expect(result.current).toBe(0);
  });

  it('ao desregistrar com a janela rolada, o progresso fica e a janela reassume a régua', () => {
    setWindowYSilently(500);
    const scroller = stubScroller();
    const source = mountSource(scroller.element);
    const { result } = renderHook(() => useScrollChrome());
    scroller.scrollTo(200);
    expect(result.current).toBe(1);
    source.unmount();
    expect(result.current).toBe(1);
    scrollTo(428);
    expect(result.current).toBe(0);
  });
});

describe('trava das barras ao responder (#1156, decisão de 2026-12-31)', () => {
  beforeEach(() => {
    resetScrollChrome();
    stubMobile(true);
    setWindowYSilently(0);
  });

  it('travar esconde as barras na hora, sem rolagem nenhuma', () => {
    const { result } = renderHook(() => useScrollChrome());
    expect(result.current).toBe(0);
    act(() => {
      holdScrollChrome();
    });
    expect(result.current).toBe(1);
  });

  it('com a trava, nem rolar para cima nem voltar ao topo traz o menu de volta', () => {
    const { result } = renderHook(() => useScrollChrome());
    let release!: () => void;
    act(() => {
      release = holdScrollChrome();
    });
    scrollTo(200);
    expect(result.current).toBe(1);
    scrollTo(128);
    expect(result.current).toBe(1);
    scrollTo(0);
    expect(result.current).toBe(1);
    act(() => {
      release();
    });
  });

  it('ao soltar, a rolagem feita durante a trava não é cobrada e a régua volta a valer', () => {
    const { result } = renderHook(() => useScrollChrome());
    let release!: () => void;
    act(() => {
      release = holdScrollChrome();
    });
    scrollTo(200);
    scrollTo(128);
    act(() => {
      release();
    });
    expect(result.current).toBe(1);
    scrollTo(56);
    expect(result.current).toBe(0);
  });

  it('duas travas: soltar uma mantém escondido, soltar a segunda libera', () => {
    const { result } = renderHook(() => useScrollChrome());
    let releaseFirst!: () => void;
    let releaseSecond!: () => void;
    act(() => {
      releaseFirst = holdScrollChrome();
      releaseSecond = holdScrollChrome();
    });
    act(() => {
      releaseFirst();
    });
    scrollTo(200);
    scrollTo(0);
    expect(result.current).toBe(1);
    act(() => {
      releaseSecond();
    });
    scrollTo(200);
    expect(result.current).toBe(1);
    scrollTo(128);
    expect(result.current).toBe(0);
  });

  it('o gancho segura enquanto ativo e solta ao desativar', () => {
    const { result } = renderHook(() => useScrollChrome());
    const hook = renderHook(
      ({ active }: { active: boolean }) => useScrollChromeHold(active),
      { initialProps: { active: false } },
    );
    expect(result.current).toBe(0);
    hook.rerender({ active: true });
    expect(result.current).toBe(1);
    scrollTo(200);
    scrollTo(0);
    expect(result.current).toBe(1);
    hook.rerender({ active: false });
    scrollTo(200);
    scrollTo(128);
    expect(result.current).toBe(0);
  });
});
