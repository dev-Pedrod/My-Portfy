import { api } from '../../../shared/api/client';
import {
  DEFAULT_SEARCH_FILTERS,
  type SearchFilters,
  type SearchResponse,
  type SearchSectionType,
} from '../types/search';

/**
 * Busca um tipo por vez no servidor. A tela dispara as três seções
 * (usuários, postagens e portfólios) em paralelo e cada uma pinta
 * quando a sua chamada volta (#837); o `type=all` segue no servidor
 * para outros consumidores, mas não sai desta tela.
 *
 * O `signal` é o do React Query repassado ao axios (#839): trocar o
 * termo ou sair da tela cancela a requisição em voo no cliente, em
 * vez de a chamada órfã terminar no servidor sem ninguém esperar.
 *
 * Cada página traz 5 itens por seção (#1142); o "ver mais" da tela
 * busca a página seguinte da mesma seção.
 *
 * Filtros e ordenação (#1144) só viram parâmetro quando fogem do
 * padrão: sem filtro, a chamada é idêntica à de antes. E cada
 * filtro só sai na chamada da seção a que pertence (#1197): a
 * ordenação é geral e vai nas três; categoria e foto, só nas
 * postagens; portfólio e não seguidos, só nos usuários. Filtro de
 * uma seção não viaja para as outras.
 */
export async function searchSection<T extends SearchSectionType>(
  q: string,
  type: T,
  page: number,
  filters: SearchFilters = DEFAULT_SEARCH_FILTERS,
  signal?: AbortSignal,
): Promise<SearchResponse[T]> {
  const params: Record<string, string | number> = { q, type, page, size: 5 };
  if (filters.sort !== 'relevance') params.sort = filters.sort;
  if (type === 'posts') {
    if (filters.categoryId !== null) params.categoryId = filters.categoryId;
    if (filters.hasPhoto) params.hasPhoto = 'true';
  }
  if (type === 'users') {
    if (filters.onlyWithPortfolio) params.onlyWithPortfolio = 'true';
    if (filters.onlyNotFollowing) params.onlyNotFollowing = 'true';
  }
  const response = await api.get<SearchResponse>('/search', {
    params,
    signal,
  });
  return response.data[type];
}
