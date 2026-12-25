import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { useVisualViewportBox } from './useVisualViewportBox';

class FakeViewport extends EventTarget {
  height = 800;
  offsetTop = 0;
}

describe('useVisualViewportBox', () => {
  const original = window.visualViewport;

  afterEach(() => {
    Object.defineProperty(window, 'visualViewport', {
      value: original,
      configurable: true,
    });
  });

  // Regressão da #704 — coberto por este teste (auditoria #734).
  it('acompanha altura e deslocamento da viewport visual (teclado)', () => {
    const viewport = new FakeViewport();
    Object.defineProperty(window, 'visualViewport', {
      value: viewport,
      configurable: true,
    });

    const { result } = renderHook(() => useVisualViewportBox());
    expect(result.current).toEqual({ top: 0, height: 800 });

    // Teclado abre: a área visível encolhe e desloca para baixo.
    act(() => {
      viewport.height = 420;
      viewport.offsetTop = 60;
      viewport.dispatchEvent(new Event('resize'));
    });
    expect(result.current).toEqual({ top: 60, height: 420 });

    act(() => {
      viewport.offsetTop = 140;
      viewport.dispatchEvent(new Event('scroll'));
    });
    expect(result.current).toEqual({ top: 140, height: 420 });
  });

  it('sem visualViewport, não aplica caixa nenhuma', () => {
    Object.defineProperty(window, 'visualViewport', {
      value: undefined,
      configurable: true,
    });
    const { result } = renderHook(() => useVisualViewportBox());
    expect(result.current).toBeUndefined();
  });
});
