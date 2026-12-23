import { create } from 'zustand';

import type { User } from '../../shared/types/user';

/** Chave com os dados públicos do usuário logado (nunca o token). */
export const CURRENT_USER_KEY = 'my-portfy:_current';

/** Rascunho do editor (features/portfolio/store). */
export const PORTFOLIO_DRAFT_KEY = 'my-portfy:_portfolio-draft';

/**
 * Chaves com dado da conta: somem no logout/expiração. Só
 * preferências não sensíveis ficam (my-portfy:feed-scope e
 * my-portfy:feed-sort: ordenação/escopo do feed, sem dado pessoal).
 */
const SESSION_KEYS = [CURRENT_USER_KEY, PORTFOLIO_DRAFT_KEY];

export function clearSessionStorage(): void {
  for (const key of SESSION_KEYS) {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  }
}

export type AuthState = {
  user: User | null;
  authenticated: boolean;
  loading: boolean;
  login: (
    username: string,
    password: string,
    redirectTo?: string,
  ) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (user: User | null) => void;
  restore: () => void;
};

function readStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(CURRENT_USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

/**
 * Sessão baseada no cookie httpOnly `myportfy_token`, definido pelo
 * back-end no login e enviado automaticamente (axios withCredentials).
 * O front guarda apenas os dados do usuário para restaurar a UI após
 * um reload; se o cookie expirar, a API responde 401 e o cliente
 * HTTP avisa o AuthProvider, que encerra a sessão local.
 *
 * `login`/`logout` precisam de navegação e toast, então quem injeta
 * as implementações é o AuthProvider (dentro do Router).
 */
const storedUser = readStoredUser();

export const useAuthStore = create<AuthState>()((set) => ({
  user: storedUser,
  authenticated: storedUser !== null,
  loading: false,
  login: async () => undefined,
  logout: async () => undefined,
  setUser: (nextUser) => {
    if (nextUser) {
      // Allowlist: só o necessário para restaurar a UI. E-mail,
      // nascimento, gênero e token nunca vão para o storage.
      const { publicId, username, fullName, profilePictureURL } = nextUser;
      localStorage.setItem(
        CURRENT_USER_KEY,
        JSON.stringify({ publicId, username, fullName, profilePictureURL }),
      );
    } else {
      localStorage.removeItem(CURRENT_USER_KEY);
    }
    set({ user: nextUser, authenticated: nextUser !== null });
  },
  restore: () => {
    const user = readStoredUser();
    set({ user, authenticated: user !== null, loading: false });
  },
}));
