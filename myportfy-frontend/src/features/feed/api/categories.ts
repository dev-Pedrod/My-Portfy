import { api } from '../../../shared/api/client';
import type { Category } from '../types/category';
import type { Page } from '../../../shared/types/page';

/** Categorias disponiveis para classificar publicacoes. */
export async function getCategories(): Promise<Category[]> {
  const response = await api.get<Page<Category>>(
    '/categories?size=50&sort=name,asc',
  );
  return response.data.content ?? [];
}
