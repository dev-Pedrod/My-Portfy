import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetScrollChrome, useScrollChrome } from './scrollChrome';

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
