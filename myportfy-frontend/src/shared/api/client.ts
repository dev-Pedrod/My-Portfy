import axios from "axios";

/**
 * Cliente HTTP único da API.
 *
 * A sessão é mantida pelo cookie httpOnly `myportfy_token`, definido
 * pelo back-end no login. O front nunca lê nem guarda o token:
 * `withCredentials` faz o navegador enviar o cookie nas requisições.
 *
 * Um 401 significa sessão inválida/expirada: o handler registrado
 * pela feature de auth encerra a sessão local e volta para o login.
 * 403 é falta de permissão para a ação e nunca derruba a sessão.
 */
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8080",
  withCredentials: true,
});

type UnauthorizedHandler = (url: string) => void;

let unauthorizedHandler: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null) {
  unauthorizedHandler = handler;
}

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      unauthorizedHandler?.(error.config?.url ?? "");
    }
    return Promise.reject(error);
  },
);
