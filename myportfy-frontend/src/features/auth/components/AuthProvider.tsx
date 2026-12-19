import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";

import { setUnauthorizedHandler } from "../../../shared/api/client";
import { useToast } from "../../../shared/ui/toast";
import { authenticate, logoutSession } from "../api/auth";
import { getUserById } from "../../profile/api/user";
import { useAuthStore } from "../store";

/**
 * Liga a store de sessão ao Router, ao toast e ao cliente HTTP:
 * restaura o usuário salvo, injeta login/logout e trata 401
 * (sessão expirada) encerrando a sessão local. 403 nunca desloga.
 */
export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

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
      useAuthStore.getState().setUser(currentUser);
      navigate(redirectTo, { replace: true });
    },
    [navigate],
  );

  const logout = useCallback(async () => {
    try {
      await logoutSession();
    } catch {
      // Mesmo se a chamada falhar (ex.: sessão já expirada ou 403 sem
      // cookie), o estado local é limpo e o usuário sai da área logada.
    } finally {
      useAuthStore.getState().setUser(null);
      queryClient.clear();
      navigate("/signin", { replace: true });
      showToast("Sessão encerrada. Até logo!", true);
    }
  }, [navigate, queryClient, showToast]);

  // Restaura na montagem, antes das guardas de rota renderizarem,
  // para não redirecionar quem tem usuário salvo.
  useState(() => {
    useAuthStore.getState().restore();
    return true;
  });

  useEffect(() => {
    useAuthStore.setState({ login, logout });
  }, [login, logout]);

  useEffect(() => {
    setUnauthorizedHandler((url) => {
      // 401 no próprio login é credencial inválida, não sessão expirada.
      if (url.includes("/login")) return;
      if (!useAuthStore.getState().user) return;
      showToast("Você foi desconectado por motivos de segurança.", false);
      void logout();
    });
    return () => setUnauthorizedHandler(null);
  }, [logout, showToast]);

  return <>{children}</>;
};
