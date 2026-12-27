import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { registerPortfolioView } from '../api/portfolio';
import { usePortfolioViewBeacon } from './usePortfolioViewBeacon';

vi.mock('../api/portfolio', () => ({
  registerPortfolioView: vi.fn(),
}));

const registerMock = vi.mocked(registerPortfolioView);

function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => state,
  });
}

describe('usePortfolioViewBeacon (#879)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    registerMock.mockResolvedValue(undefined);
    setVisibility('visible');
  });

  afterEach(() => {
    setVisibility('visible');
  });

  it('dispara uma vez quando o portfólio público carrega', () => {
    const { rerender } = renderHook(
      ({ publicId }: { publicId: string | null }) =>
        usePortfolioViewBeacon(publicId),
      { initialProps: { publicId: null as string | null } },
    );
    expect(registerMock).not.toHaveBeenCalled();

    rerender({ publicId: 'portfolio-1' });
    expect(registerMock).toHaveBeenCalledTimes(1);
    expect(registerMock).toHaveBeenCalledWith('portfolio-1');

    // Mesma exibição (re-render) não dispara de novo.
    rerender({ publicId: 'portfolio-1' });
    expect(registerMock).toHaveBeenCalledTimes(1);
  });

  it('dispara de novo ao trocar de portfólio', () => {
    const { rerender } = renderHook(
      ({ publicId }: { publicId: string | null }) =>
        usePortfolioViewBeacon(publicId),
      { initialProps: { publicId: 'portfolio-1' } },
    );
    rerender({ publicId: 'portfolio-2' });
    expect(registerMock).toHaveBeenCalledTimes(2);
    expect(registerMock).toHaveBeenLastCalledWith('portfolio-2');
  });

  it('aba escondida espera ficar visível para disparar', () => {
    setVisibility('hidden');
    renderHook(() => usePortfolioViewBeacon('portfolio-1'));
    expect(registerMock).not.toHaveBeenCalled();

    setVisibility('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(registerMock).toHaveBeenCalledTimes(1);
  });

  it('falha do beacon é silenciosa', async () => {
    registerMock.mockRejectedValue(new Error('rede fora'));
    renderHook(() => usePortfolioViewBeacon('portfolio-1'));
    expect(registerMock).toHaveBeenCalledTimes(1);
    // Sem unhandled rejection: o hook engole a falha.
    await Promise.resolve();
  });
});
