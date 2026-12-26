import { api } from '../../../shared/api/client';
import type { SearchResponse, SearchSectionType } from '../types/search';

/**
 * Busca um tipo por vez no servidor. A tela dispara as três seções
 * (usuários, postagens e portfólios) em paralelo e cada uma pinta
 * quando a sua chamada volta (#837); o `type=all` segue no servidor
 * para outros consumidores, mas não sai desta tela.
 */
export async function searchSection<T extends SearchSectionType>(
  q: string,
  type: T,
  page: number,
): Promise<SearchResponse[T]> {
  const response = await api.get<SearchResponse>('/search', {
    params: { q, type, page, size: 10 },
  });
  return response.data[type];
}
