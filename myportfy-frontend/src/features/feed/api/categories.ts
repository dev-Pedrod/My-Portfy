import { api } from '../../../shared/api/client';
import type { Category } from '../types/category';

/** Categorias disponiveis para classificar publicacoes. */
export async function getCategories(): Promise<Category[]> {
  const response = await api.get<Category[]>('/categories');
  return response.data ?? [];
}
