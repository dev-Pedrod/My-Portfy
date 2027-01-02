import { useInfiniteQuery } from '@tanstack/react-query';

import { queryKeys } from '../../../shared/api/query-keys';
import { searchSection } from '../api/search';
import {
  DEFAULT_SEARCH_FILTERS,
  MIN_SEARCH_TERM_LENGTH,
  type SearchFilters,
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
 *
 * Exceção da #1196, generalizada na #1229: sem termo, cada seção
 * dispara quando um filtro dela está aplicado (postagens com
 * categoria ou foto; usuários com portfólio ou quem não sigo),
 * espelhando a régua do servidor; portfólios continuam exigindo o
 * termo mínimo.
 *
 * Os filtros (#1144) entram na chave da query: trocar filtro é
 * outra busca, com a paginação recomeçando da primeira página —
 * nunca uma mistura de páginas filtradas e não filtradas.
 */
export function useSearchSection<T extends SearchSectionType>(
  q: string,
  type: T,
  filters: SearchFilters = DEFAULT_SEARCH_FILTERS,
) {
  return useInfiniteQuery({
    queryKey: [...queryKeys.search(q, type), filters],
    queryFn: ({ pageParam, signal }) =>
      searchSection(q, type, pageParam, filters, signal),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.hasNext ? lastPage.page + 1 : undefined,
    enabled:
      q.trim().length >= MIN_SEARCH_TERM_LENGTH ||
      (type === 'posts' && (filters.categoryId !== null || filters.hasPhoto)) ||
      (type === 'users' &&
        (filters.onlyWithPortfolio || filters.onlyNotFollowing)),
    staleTime: 30_000,
  });
}
