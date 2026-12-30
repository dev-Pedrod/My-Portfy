import { api } from '../../../shared/api/client';
import type { SearchResponse, SearchSectionType } from '../types/search';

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
 */
export async function searchSection<T extends SearchSectionType>(
  q: string,
  type: T,
  page: number,
  signal?: AbortSignal,
): Promise<SearchResponse[T]> {
  const response = await api.get<SearchResponse>('/search', {
    params: { q, type, page, size: 5 },
    signal,
  });
  return response.data[type];
}
