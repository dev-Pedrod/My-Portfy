import { api } from '../../../shared/api/client';
import type { SearchResponse, SearchType } from '../types/search';

/** Busca global no servidor (usuários, postagens e portfólios). */
export async function searchAll(q: string, type: SearchType, page: number) {
  const response = await api.get<SearchResponse>('/search', {
    params: { q, type, page, size: 10 },
  });
  return response.data;
}
