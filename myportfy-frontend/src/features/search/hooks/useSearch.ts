import { useInfiniteQuery } from '@tanstack/react-query';

import { queryKeys } from '../../../shared/api/query-keys';
import { searchSection } from '../api/search';
import {
  MIN_SEARCH_TERM_LENGTH,
  type SearchSectionType,
} from '../types/search';

/**
 * Uma seção da busca por vez (#837): a tela monta as três seções e
 * cada hook dispara a sua chamada em paralelo — a seção pinta quando
 * a sua resposta volta, sem esperar as outras, e o "ver mais" busca
 * a próxima página só dela.
 *
 * Abaixo do termo mínimo nenhuma chamada sai (#839), e o `signal`
 * da queryFn atravessa até o axios: trocar o termo cancela a busca
 * anterior em voo em vez de deixá-la terminar órfã no servidor.
 */
export function useSearchSection<T extends SearchSectionType>(
  q: string,
  type: T,
) {
  return useInfiniteQuery({
    queryKey: queryKeys.search(q, type),
    queryFn: ({ pageParam, signal }) =>
      searchSection(q, type, pageParam, signal),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.hasNext ? lastPage.page + 1 : undefined,
    enabled: q.trim().length >= MIN_SEARCH_TERM_LENGTH,
    staleTime: 30_000,
  });
}
