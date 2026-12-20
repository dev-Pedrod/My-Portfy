import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useCallback } from "react";

import { queryKeys } from "../../../shared/api/query-keys";
import { getCategories } from "../api/categories";
import { getAllPosts } from "../api/posts";

/**
 * Feed da comunidade com cache: voltar para a tela reaproveita a
 * última página; buscar mantém a lista anterior enquanto a API
 * confirma (o filtro client-side responde na hora).
 */
export function useFeed(search: string, category?: string) {
  return useQuery({
    queryKey: [...queryKeys.feed(search), category ?? ""],
    queryFn: () => getAllPosts({ search, category }),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
}

/** Categorias mudam raramente: cache longo. */
export function useCategories() {
  return useQuery({
    queryKey: queryKeys.categories,
    queryFn: getCategories,
    staleTime: 10 * 60_000,
  });
}

/** Invalida o feed após publicar/editar/excluir. */
export function useInvalidateFeed() {
  const queryClient = useQueryClient();
  return useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ["feed"] });
  }, [queryClient]);
}
