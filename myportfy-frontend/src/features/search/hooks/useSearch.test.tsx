import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

import { searchSection } from '../api/search';
import type {
  SearchPage as SearchPageData,
  SearchSectionType,
  UserResult,
} from '../types/search';
import { useSearchSection } from './useSearch';

vi.mock('../api/search', () => ({ searchSection: vi.fn() }));

const searchSectionMock = searchSection as unknown as Mock<
  (
    q: string,
    type: SearchSectionType,
    page: number,
    signal?: AbortSignal,
  ) => Promise<SearchPageData<UserResult>>
>;

function pageWith(content: UserResult[]) {
  return { content, page: 0, size: 10, hasNext: false };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function setup(initialQ: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const view = renderHook(({ q }) => useSearchSection(q, 'users'), {
    initialProps: { q: initialQ },
    wrapper,
  });
  return { ...view, queryClient };
}

const reactUser: UserResult = {
  publicId: 'user-1',
  username: 'reactdev',
  fullName: 'React Dev',
};

const javaUser: UserResult = {
  publicId: 'user-2',
  username: 'javadev',
  fullName: 'Java Dev',
};

describe('useSearchSection', () => {
  beforeEach(() => vi.clearAllMocks());

  // #839: abaixo de 3 caracteres a query fica desabilitada e nenhuma
  // chamada sai da tela.
  it('termo com menos de 3 caracteres não dispara chamada (#839)', async () => {
    const { result } = setup('re');

    await act(async () => undefined);

    expect(searchSectionMock).not.toHaveBeenCalled();
    expect(result.current.fetchStatus).toBe('idle');
  });

  // #839: trocar o termo com a busca em voo aborta o signal da
  // chamada anterior, e a resposta atrasada dela nunca sobrescreve
  // o resultado do termo novo.
  it('trocar o termo cancela a busca em voo e ignora a resposta atrasada (#839)', async () => {
    const signals = new Map<string, AbortSignal>();
    const pending = new Map<
      string,
      ReturnType<typeof deferred<SearchPageData<UserResult>>>
    >();
    searchSectionMock.mockImplementation((q, _type, _page, signal) => {
      const control = deferred<SearchPageData<UserResult>>();
      signals.set(q, signal as AbortSignal);
      pending.set(q, control);
      return control.promise;
    });

    const { result, rerender } = setup('react');
    await waitFor(() => expect(signals.has('react')).toBe(true));
    expect(signals.get('react')).toBeInstanceOf(AbortSignal);
    expect(signals.get('react')?.aborted).toBe(false);

    rerender({ q: 'java' });
    await waitFor(() => expect(signals.has('java')).toBe(true));
    expect(signals.get('react')?.aborted).toBe(true);

    pending.get('java')?.resolve(pageWith([javaUser]));
    await waitFor(() =>
      expect(result.current.data?.pages[0]?.content[0]?.username).toBe(
        'javadev',
      ),
    );

    // A resposta da busca cancelada chega tarde: não pode
    // sobrescrever o que o termo novo já mostrou.
    await act(async () => {
      pending.get('react')?.resolve(pageWith([reactUser]));
    });
    expect(result.current.data?.pages[0]?.content[0]?.username).toBe('javadev');
  });
});
