import { useInfiniteQuery } from '@tanstack/react-query';

import { queryKeys } from '../../../shared/api/query-keys';
import { searchSection } from '../api/search';
import type { SearchSectionType } from '../types/search';

/**
 * Uma seção da busca por vez (#837): a tela monta as três seções e
 * cada hook dispara a sua chamada em paralelo — a seção pinta quando
 * a sua resposta volta, sem esperar as outras, e o "ver mais" busca
 * a próxima página só dela.
 */
export function useSearchSection<T extends SearchSectionType>(
  q: string,
  type: T,
) {
  return useInfiniteQuery({
    queryKey: queryKeys.search(q, type),
    queryFn: ({ pageParam }) => searchSection(q, type, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.hasNext ? lastPage.page + 1 : undefined,
    enabled: q.trim().length >= 2,
    staleTime: 30_000,
  });
}
