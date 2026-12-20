import { api } from "../../../shared/api/client";
import {
  IMAGE_PRESETS,
  compressImage,
} from "../../../shared/lib/image-compression";
import type { Navbar, Portfolio, PortfolioSection, Template } from "../types";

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
  // Foto protagonista: maior e com qualidade alta para retina; a
  // entrega responsiva evita baixar esse arquivo em tela pequena.
  const compressed = await compressImage(file, IMAGE_PRESETS.hero);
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

/**
 * Upload da logo em imagem: raster comprime no cliente para o tamanho
 * de exibição; SVG sobe como está e é sanitizado no servidor (sem
 * script/referência externa). O back só hospeda e devolve a URL —
 * persistir é o PUT /templates/me do editor.
 */
export async function uploadPortfolioLogo(file: File): Promise<string> {
  const prepared =
    file.type.toLowerCase() === "image/svg+xml"
      ? file
      : await compressImage(file, { maxDimension: 800 });
  const formData = new FormData();
  formData.append("file", prepared);
  const response = await api.post<{ logoImageUrl: string }>(
    "/templates/me/logo",
    formData,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  return response.data.logoImageUrl;
}

/**
 * Upload da foto de um card (projeto/item): qualidade alta para o
 * tamanho exibido em retina, sem arquivo gigante. Reaproveita o
 * endpoint autenticado de foto do portfólio — o back só hospeda e
 * devolve a URL; persistir no item é o PUT /templates/me do editor,
 * então abandonar sem salvar não troca a foto pública do card.
 */
export async function uploadPortfolioCardImage(
  file: File,
): Promise<string> {
  const compressed = await compressImage(file, IMAGE_PRESETS.card);
  const formData = new FormData();
  formData.append("file", compressed);
  const response = await api.post<{ photoUrl: string }>(
    "/templates/me/photo",
    formData,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  return response.data.photoUrl;
}

/** Preset próprio da biblioteca: seção salva pelo usuário. */
export type MyPreset = { id: number; name: string; section: PortfolioSection };

export async function getMyPresets(): Promise<MyPreset[]> {
  const response = await api.get<MyPreset[]>("/templates/me/presets");
  return response.data;
}

export async function createMyPreset(name: string, section: PortfolioSection): Promise<MyPreset> {
  const response = await api.post<MyPreset>("/templates/me/presets", { name, section });
  return response.data;
}

export async function deleteMyPreset(id: number): Promise<void> {
  await api.delete(`/templates/me/presets/${id}`);
}
