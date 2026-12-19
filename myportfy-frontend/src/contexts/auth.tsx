import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useNavigate } from "react-router-dom";

import { authenticate, logoutSession } from "../service/auth.service";
import { getUserById } from "../service/user.service";
import type { User } from "../types/user";
import { useToast } from "../shared/ui/toast";

/** Chave com os dados públicos do usuário logado (nunca o token). */
const CURRENT_USER_KEY = "my-portfy:_current";

export type AuthContextValue = {
  user: User | null;
  authenticated: boolean;
  loading: boolean;
  login: (username: string, password: string, redirectTo?: string) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (user: User | null) => void;
};

export const AuthContext = createContext<AuthContextValue>({
  user: null,
  authenticated: false,
  loading: true,
  login: async () => undefined,
  logout: async () => undefined,
  setUser: () => undefined,
});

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
 * um reload; se o cookie expirar, as chamadas à API retornam 401/403
 * e os fluxos existentes chamam `logout`.
 */
export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUserState] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { showToast } = useToast();

  useEffect(() => {
    setUserState(readStoredUser());
    setLoading(false);
  }, []);

  const setUser = useCallback((nextUser: User | null) => {
    setUserState(nextUser);
    if (nextUser) {
      // Garante que nenhum token vá para o storage, mesmo que a API
      // um dia devolva um no corpo do usuário.
      const { password: _password, ...publicUser } = nextUser;
      localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(publicUser));
    } else {
      localStorage.removeItem(CURRENT_USER_KEY);
    }
  }, []);

  const login = useCallback(
    async (username: string, password: string, redirectTo = "/feed") => {
      const response = await authenticate({ username, password });
      const userId =
        (response.headers["user_id"] as string | undefined) ??
        (response.data as { id?: number } | undefined)?.id;

      if (userId === undefined || userId === null || userId === "") {
        throw new Error("Resposta de login sem o id do usuário.");
      }

      const currentUser = await getUserById(userId);
      setUser(currentUser);
      navigate(redirectTo, { replace: true });
    },
    [navigate, setUser],
  );

  const logout = useCallback(async () => {
    try {
      await logoutSession();
    } catch {
      // Mesmo se a chamada falhar (ex.: sessão já expirada ou 403 sem
      // cookie), o estado local é limpo e o usuário sai da área logada.
    } finally {
      setUser(null);
      navigate("/signin", { replace: true });
      showToast("Sessão encerrada. Até logo!", true);
    }
  }, [navigate, setUser, showToast]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      authenticated: user !== null,
      loading,
      login,
      logout,
      setUser,
    }),
    [user, loading, login, logout, setUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
