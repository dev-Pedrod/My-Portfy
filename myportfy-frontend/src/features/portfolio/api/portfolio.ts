import { api, UPLOAD_TIMEOUT_MS } from '../../../shared/api/client';
import type { Portfolio, PortfolioSection } from '../types';

/** Portfólio do usuário logado; o back cria o padrão se ainda não existir. */
export async function getMyPortfolio(): Promise<Portfolio> {
  const response = await api.get<Portfolio>('/templates/me');
  return response.data;
}

/** Salva o conteúdo completo do portfólio do usuário logado. */
export async function saveMyPortfolio(
  portfolio: Portfolio,
): Promise<Portfolio> {
  const response = await api.put<Portfolio>('/templates/me', portfolio);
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
 * Upload da foto do portfólio: arquivo original (como nos posts)
 * para POST /templates/me/photo. O back só hospeda e devolve
 * a URL — persistir no portfólio é o PUT /templates/me do editor.
 */
export async function uploadPortfolioPhoto(file: File): Promise<string> {
  // Arquivo original, sem reencodar no cliente (#523); a entrega
  // responsiva deriva o tamanho de exibição a partir da URL salva.
  const formData = new FormData();
  formData.append('file', file);
  const response = await api.post<{ photoUrl: string }>(
    '/templates/me/photo',
    formData,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: UPLOAD_TIMEOUT_MS,
    },
  );
  return response.data.photoUrl;
}

/** Post do dono, para o seletor de publicações destacadas. */
export type MyPost = {
  publicId: string;
  title: string;
  content: string | null;
  imageURL: string | null;
  reactionCount: number;
  commentCount: number;
};

/** Posts do usuário logado, com busca opcional (seletor de destaques). */
export async function getMyPosts(search = ''): Promise<MyPost[]> {
  const response = await api.get<MyPost[]>('/posts/mine', {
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

/**
 * Beacon de visualização da página pública (#879): avisa que a
 * página foi efetivamente exibida para a visita contar uma vez
 * por visitante. Fire-and-forget — quem chama ignora o resultado
 * e a falha é silenciosa; a resposta não traz contador nenhum.
 */
export async function registerPortfolioView(publicId: string): Promise<void> {
  await api.post(`/templates/${encodeURIComponent(publicId)}/views`);
}

/**
 * Upload da logo em imagem: o arquivo original sobe como está; o SVG
 * é sanitizado no servidor (sem script/referência externa). O back
 * só hospeda e devolve a URL — persistir é o PUT /templates/me do
 * editor.
 */
export async function uploadPortfolioLogo(file: File): Promise<string> {
  // Original como está (#523), SVG ou raster; o SVG é sanitizado no
  // servidor (sem script/referência externa).
  const formData = new FormData();
  formData.append('file', file);
  const response = await api.post<{ logoImageUrl: string }>(
    '/templates/me/logo',
    formData,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: UPLOAD_TIMEOUT_MS,
    },
  );
  return response.data.logoImageUrl;
}

/**
 * Upload da foto de um card (projeto/item): arquivo original, na
 * resolução real. Reaproveita o endpoint autenticado de foto do
 * portfólio — o back só hospeda e devolve a URL; persistir no item
 * é o PUT /templates/me do editor, então abandonar sem salvar não
 * troca a foto pública do card.
 */
export async function uploadPortfolioCardImage(file: File): Promise<string> {
  // Arquivo original, sem reencodar no cliente (#523).
  const formData = new FormData();
  formData.append('file', file);
  const response = await api.post<{ photoUrl: string }>(
    '/templates/me/photo',
    formData,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: UPLOAD_TIMEOUT_MS,
    },
  );
  return response.data.photoUrl;
}

/** Preset próprio da biblioteca: seção salva pelo usuário. */
export type MyPreset = {
  publicId: string;
  name: string;
  section: PortfolioSection;
};

export async function getMyPresets(): Promise<MyPreset[]> {
  const response = await api.get<MyPreset[]>('/templates/me/presets');
  return response.data;
}

export async function createMyPreset(
  name: string,
  section: PortfolioSection,
): Promise<MyPreset> {
  const response = await api.post<MyPreset>('/templates/me/presets', {
    name,
    section,
  });
  return response.data;
}

export async function deleteMyPreset(id: string): Promise<void> {
  await api.delete(`/templates/me/presets/${id}`);
}
