import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

import { searchSection } from '../api/search';
import {
  DEFAULT_SEARCH_FILTERS,
  type SearchFilters,
  type SearchPage as SearchPageData,
  type SearchSectionType,
  type UserResult,
} from '../types/search';
import { useSearchSection } from './useSearch';

vi.mock('../api/search', () => ({ searchSection: vi.fn() }));

const searchSectionMock = searchSection as unknown as Mock<
  (
    q: string,
    type: SearchSectionType,
    page: number,
    filters: SearchFilters,
    signal?: AbortSignal,
  ) => Promise<SearchPageData<UserResult>>
>;

function pageWith(content: UserResult[]) {
  return { content, page: 0, size: 5, hasNext: false };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function setup(
  initialQ: string,
  type: SearchSectionType = 'users',
  initialFilters: SearchFilters = DEFAULT_SEARCH_FILTERS,
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const view = renderHook(
    ({ q, filters }: { q: string; filters: SearchFilters }) =>
      // O tipo da seção varia no setup (#1196); as asserções leem
      // o resultado como o da seção de usuários, a padrão daqui.
      useSearchSection(q, type, filters) as ReturnType<
        typeof useSearchSection<'users'>
      >,
    {
      initialProps: { q: initialQ, filters: initialFilters },
      wrapper,
    },
  );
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

  // #1196: sem termo, a seção de postagens dispara com o filtro
  // de categoria (chegada do clique na hashtag); as outras seções
  // continuam desabilitadas, como o servidor faz.
  it('postagens sem termo disparam com categoria; usuários, não (#1196)', async () => {
    searchSectionMock.mockResolvedValue(pageWith([]));
    const withCategory: SearchFilters = {
      ...DEFAULT_SEARCH_FILTERS,
      categoryId: 7,
    };

    const posts = setup('', 'posts', withCategory);
    await waitFor(() =>
      expect(searchSectionMock).toHaveBeenCalledWith(
        '',
        'posts',
        0,
        withCategory,
        expect.any(AbortSignal),
      ),
    );
    posts.unmount();

    searchSectionMock.mockClear();
    const users = setup('', 'users', withCategory);
    await act(async () => undefined);
    expect(searchSectionMock).not.toHaveBeenCalled();
    expect(users.result.current.fetchStatus).toBe('idle');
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
    searchSectionMock.mockImplementation(
      (q, _type, _page, _filters, signal) => {
        const control = deferred<SearchPageData<UserResult>>();
        signals.set(q, signal as AbortSignal);
        pending.set(q, control);
        return control.promise;
      },
    );

    const { result, rerender } = setup('react');
    await waitFor(() => expect(signals.has('react')).toBe(true));
    expect(signals.get('react')).toBeInstanceOf(AbortSignal);
    expect(signals.get('react')?.aborted).toBe(false);

    rerender({ q: 'java', filters: DEFAULT_SEARCH_FILTERS });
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

  // #1144: trocar o filtro é outra busca — a chamada sai com os
  // filtros novos e a paginação recomeça da página zero, sem
  // misturar páginas da busca anterior.
  it('trocar o filtro refaz a busca da página zero com os filtros novos (#1144)', async () => {
    searchSectionMock.mockResolvedValue(pageWith([reactUser]));
    const { result, rerender } = setup('react');
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(searchSectionMock).toHaveBeenCalledWith(
      'react',
      'users',
      0,
      DEFAULT_SEARCH_FILTERS,
      expect.any(AbortSignal),
    );

    const newest: SearchFilters = {
      ...DEFAULT_SEARCH_FILTERS,
      sort: 'newest',
      onlyWithPortfolio: true,
    };
    rerender({ q: 'react', filters: newest });

    await waitFor(() =>
      expect(searchSectionMock).toHaveBeenCalledWith(
        'react',
        'users',
        0,
        newest,
        expect.any(AbortSignal),
      ),
    );
    // A busca nova resolve com uma página só: nada da paginação
    // anterior vaza para o resultado filtrado.
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.pages).toHaveLength(1);
    expect(result.current.data?.pages[0]?.content[0]?.username).toBe(
      'reactdev',
    );
  });
});
