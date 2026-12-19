import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { queryKeys } from "../../../shared/api/query-keys";
import {
  applyTemplatePreset,
  getMyPortfolio,
  getPortfolioByUsername,
  getTemplateById,
  saveMyPortfolio,
  saveNavbar,
  type TemplatePreset,
} from "../api/portfolio";
import type { Navbar, Portfolio } from "../types";

/** Portfólio público: cache longo, é a página mais compartilhada. */
export function usePublicPortfolio(username: string) {
  return useQuery({
    queryKey: queryKeys.publicPortfolio(username),
    queryFn: () => getPortfolioByUsername(username),
    enabled: username.length > 0,
    staleTime: 5 * 60_000,
  });
}

/** Portfólio do usuário logado (editor). */
export function useMyPortfolio(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.myPortfolio,
    queryFn: getMyPortfolio,
    enabled,
    staleTime: 30_000,
  });
}

export function useSavePortfolio() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (portfolio: Portfolio) => saveMyPortfolio(portfolio),
    onSuccess: (saved) => {
      queryClient.setQueryData(queryKeys.myPortfolio, saved);
      if (saved.username) {
        queryClient.setQueryData(
          queryKeys.publicPortfolio(saved.username),
          saved,
        );
      }
    },
  });
}

export function useApplyTemplatePreset() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (preset: TemplatePreset) => applyTemplatePreset(preset),
    onSuccess: (saved) => {
      queryClient.setQueryData(queryKeys.myPortfolio, saved);
      if (saved.username) {
        queryClient.setQueryData(
          queryKeys.publicPortfolio(saved.username),
          saved,
        );
      }
    },
  });
}

/** Template legado por id; sem id, nenhuma chamada é feita. */
export function useTemplateById(id: string | undefined) {
  return useQuery({
    queryKey: ["portfolio", "template", id],
    queryFn: () => getTemplateById(id as string),
    enabled: Boolean(id),
    staleTime: 5 * 60_000,
  });
}

export function useSaveNavbar() {
  return useMutation({
    mutationFn: (navbar: Navbar) => saveNavbar(navbar),
  });
}
