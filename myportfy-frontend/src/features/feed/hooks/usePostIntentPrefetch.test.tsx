import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getComments } from '../../engagement/api/interactions';
import { getPostById } from '../api/posts';
import {
  prefetchAllowed,
  usePostIntentPrefetch,
} from './usePostIntentPrefetch';

vi.mock('../api/posts', () => ({ getPostById: vi.fn() }));
vi.mock('../../engagement/api/interactions', () => ({
  getComments: vi.fn(),
}));
vi.mock('../components/PostDetailModal', () => ({
  PostDetailModal: () => null,
}));

const getPostByIdMock = vi.mocked(getPostById);
const getCommentsMock = vi.mocked(getComments);

function setConnection(connection: unknown) {
  Object.defineProperty(window.navigator, 'connection', {
    value: connection,
    configurable: true,
  });
}

function setup(publicId: string | undefined) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const prefetchSpy = vi.spyOn(queryClient, 'prefetchQuery');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const view = renderHook(() => usePostIntentPrefetch(publicId), { wrapper });
  return { ...view, prefetchSpy };
}

describe('usePostIntentPrefetch (#629)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    setConnection(undefined);
    getPostByIdMock.mockResolvedValue({ publicId: 'post-1' } as never);
    getCommentsMock.mockResolvedValue({ items: [], nextCursor: null } as never);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('mouse parado 75ms no card antecipa detalhe e comentários', async () => {
    const { result, prefetchSpy } = setup('post-1');
    result.current.onPointerEnter?.();
    expect(prefetchSpy).not.toHaveBeenCalled();
    await act(async () => {
      vi.advanceTimersByTime(75);
    });
    expect(prefetchSpy).toHaveBeenCalledTimes(2);
    expect(prefetchSpy).toHaveBeenCalledWith(
      expect.objectContaining({ queryKey: ['post', 'post-1'] }),
    );
    expect(prefetchSpy).toHaveBeenCalledWith(
      expect.objectContaining({ queryKey: ['comments', 'post-1', 'recent'] }),
    );
  });

  it('mouse que só atravessa o card não dispara nada', async () => {
    const { result, prefetchSpy } = setup('post-1');
    result.current.onPointerEnter?.();
    result.current.onPointerLeave?.();
    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    expect(prefetchSpy).not.toHaveBeenCalled();
  });

  it('toque dispara na hora, uma vez só', async () => {
    const { result, prefetchSpy } = setup('post-1');
    result.current.onTouchStart?.();
    result.current.onTouchStart?.();
    expect(prefetchSpy).toHaveBeenCalledTimes(2);
  });

  it('economia de dados ligada: nada é antecipado', async () => {
    setConnection({ saveData: true, effectiveType: '4g' });
    const { result, prefetchSpy } = setup('post-1');
    result.current.onTouchStart?.();
    result.current.onPointerEnter?.();
    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    expect(prefetchSpy).not.toHaveBeenCalled();
  });

  it('sem publicId, nenhum handler é devolvido', () => {
    const { result } = setup(undefined);
    expect(result.current.onPointerEnter).toBeUndefined();
    expect(result.current.onTouchStart).toBeUndefined();
  });
});

describe('prefetchAllowed (#629)', () => {
  afterEach(() => setConnection(undefined));

  it('sem API de conexão, permite', () => {
    setConnection(undefined);
    expect(prefetchAllowed()).toBe(true);
  });

  it('2g e slow-2g bloqueiam; 3g/4g permitem', () => {
    setConnection({ effectiveType: '2g' });
    expect(prefetchAllowed()).toBe(false);
    setConnection({ effectiveType: 'slow-2g' });
    expect(prefetchAllowed()).toBe(false);
    setConnection({ effectiveType: '3g' });
    expect(prefetchAllowed()).toBe(true);
    setConnection({ effectiveType: '4g' });
    expect(prefetchAllowed()).toBe(true);
  });
});
