import { api } from "../api/api";
import type { Portfolio } from "../types/template";

/** Portfólio do usuário logado; o back cria o padrão se ainda não existir. */
export async function getMyPortfolio(): Promise<Portfolio> {
  const response = await api.get<Portfolio>("/templates/me");
  return response.data;
}

/** Salva o conteúdo completo do portfólio do usuário logado. */
export async function saveMyPortfolio(portfolio: Portfolio): Promise<Portfolio> {
  const response = await api.put<Portfolio>("/templates/me", portfolio);
  return response.data;
}

/** Portfólio público por username (somente leitura, sem login). */
export async function getPortfolioByUsername(
  username: string,
): Promise<Portfolio> {
  const response = await api.get<Portfolio>(
    `/templates/by-username/${encodeURIComponent(username)}`,
  );
  return response.data;
}
