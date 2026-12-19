import axios from "axios";

/**
 * Cliente HTTP da API.
 *
 * A sessão é mantida pelo cookie httpOnly `myportfy_token`, definido
 * pelo back-end no login. O front nunca lê nem guarda o token:
 * `withCredentials` faz o navegador enviar o cookie nas requisições.
 */
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8080",
  withCredentials: true,
});
