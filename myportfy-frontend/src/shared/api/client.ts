import axios, { type InternalAxiosRequestConfig } from 'axios';

/**
 * Cliente HTTP único da API.
 *
 * A sessão usa dois cookies httpOnly definidos pelo back-end: access
 * token curto (`myportfy_token`) e refresh token rotativo de caminho
 * restrito. O front nunca lê nem guarda token: `withCredentials` faz o
 * navegador enviar os cookies.
 *
 * Um 401 fora do login significa access expirado: o cliente tenta
 * renovar uma única vez (fila única para requisições simultâneas) e
 * repete a requisição original. Se a renovação falhar, o handler da
 * feature de auth encerra a sessão local e volta para o login.
 * 403 é falta de permissão para a ação e nunca derruba a sessão.
 */
/**
 * Timeout padrão generoso para o cold start do servidor gratuito
 * (~1 min no pior caso observado fica para o retry de leitura), mas
 * finito: requisição pendurada não segura a tela para sempre.
 * Upload de imagem tem teto próprio, maior.
 */
export const API_TIMEOUT_MS = 45_000;
export const UPLOAD_TIMEOUT_MS = 180_000;

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080',
  withCredentials: true,
  timeout: API_TIMEOUT_MS,
});

type UnauthorizedHandler = (url: string) => void;

let unauthorizedHandler: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null) {
  unauthorizedHandler = handler;
}

type RetriableConfig = InternalAxiosRequestConfig & {
  _authRetried?: boolean;
  _skipAuthRefresh?: boolean;
};

let refreshInFlight: Promise<void> | null = null;

/**
 * Renova a sessão pelo refresh token. Chamadas simultâneas compartilham
 * a mesma promessa: uma só rotação por vez, sem loop de retry. O header
 * customizado é a defesa CSRF exigida pelo back-end.
 */
export function refreshSession(): Promise<void> {
  refreshInFlight ??= api
    .post('/auth/refresh-token', null, {
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
      _skipAuthRefresh: true,
    } as unknown as RetriableConfig)
    .then(() => undefined)
    .finally(() => {
      refreshInFlight = null;
    });
  return refreshInFlight;
}

function isAuthEndpoint(url: string): boolean {
  return (
    url.includes('/login') ||
    url.includes('/auth/refresh-token') ||
    url.includes('/auth/logout')
  );
}

api.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!axios.isAxiosError(error) || error.response?.status !== 401) {
      return Promise.reject(error);
    }
    const config = error.config as RetriableConfig | undefined;
    const url = config?.url ?? '';
    if (!config || config._skipAuthRefresh || isAuthEndpoint(url)) {
      // 401 no login é credencial inválida; no refresh/logout, quem
      // chamou trata. Nenhum dos dois entra no ciclo de renovação.
      if (config && !config._skipAuthRefresh && !isAuthEndpoint(url)) {
        unauthorizedHandler?.(url);
      }
      return Promise.reject(error);
    }
    if (config._authRetried) {
      unauthorizedHandler?.(url);
      return Promise.reject(error);
    }
    try {
      await refreshSession();
    } catch (refreshError) {
      // Só expira a sessão se o refresh foi recusado (401). Erro de
      // rede/5xx (ex.: cold start do servidor) não desloga ninguém.
      if (
        axios.isAxiosError(refreshError) &&
        refreshError.response?.status === 401
      ) {
        unauthorizedHandler?.(url);
      }
      return Promise.reject(error);
    }
    config._authRetried = true;
    return api(config);
  },
);
