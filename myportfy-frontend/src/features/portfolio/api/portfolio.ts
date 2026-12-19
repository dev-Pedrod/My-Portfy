import { api } from "../../../shared/api/client";
import { compressImage } from "../../../shared/lib/image-compression";
import type { Navbar, Portfolio, Template } from "../types";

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

/** Preset visual de um template da home (cor de destaque + fontes). */
export type TemplatePreset = {
  accentColor: string;
  headingFont: string;
  bodyFont: string;
};

/**
 * Aplica o preset visual de um template ao portfólio do usuário
 * logado, preservando todo o conteúdo (nome, headline, bio, foto e
 * seções): busca o portfólio atual e salva de volta só trocando
 * cor/fontes.
 */
export async function applyTemplatePreset(
  preset: TemplatePreset,
): Promise<Portfolio> {
  const current = await getMyPortfolio();
  return saveMyPortfolio({ ...current, ...preset });
}

/**
 * Upload da foto do portfólio: comprime no cliente (como nos posts)
 * e sobe para POST /templates/me/photo. O back só hospeda e devolve
 * a URL — persistir no portfólio é o PUT /templates/me do editor.
 */
export async function uploadPortfolioPhoto(file: File): Promise<string> {
  const compressed = await compressImage(file);
  const formData = new FormData();
  formData.append("file", compressed);
  const response = await api.post<{ photoUrl: string }>(
    "/templates/me/photo",
    formData,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  return response.data.photoUrl;
}

/** Post do dono, para o seletor de publicações destacadas. */
export type MyPost = {
  id: number;
  title: string;
  description: string | null;
  content: string | null;
  imageURL: string | null;
  reactionCount: number;
  commentCount: number;
};

/** Posts do usuário logado, com busca opcional (seletor de destaques). */
export async function getMyPosts(search = ""): Promise<MyPost[]> {
  const response = await api.get<MyPost[]>("/posts/mine", {
    params: search.trim() ? { search: search.trim() } : {},
  });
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

/** Template legado por id numérico (GET /templates/:id). */
export async function getTemplateById(id: string) {
  const response = await api.get<Template>(`/templates/${id}`);
  return response.data;
}

/** Salva a navbar do template legado. */
export async function saveNavbar(navbar: Navbar) {
  return api.put("/templates/navbar", navbar);
}
