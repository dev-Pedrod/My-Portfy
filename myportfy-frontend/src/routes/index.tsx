import { lazy, Suspense, type ReactNode } from "react";
import {
  BrowserRouter as Router,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";

import { QueryClientProvider } from "@tanstack/react-query";

import { Loading } from "../shared/ui/Loading";
import { AuthProvider } from "../features/auth/components/AuthProvider";
import { useAuth } from "../features/auth/hooks/useAuth";
import { ToastProvider } from "../shared/ui/toast";
import { queryClient } from "../shared/api/query-client";
import { ForgotPage } from "../features/auth/pages/ForgotPage";
import { HomePage } from "./HomePage";
import { LoginPage } from "../features/auth/pages/LoginPage";
import { ProfilePage } from "../features/profile/pages/ProfilePage";
import { SettingsPage } from "../features/profile/pages/SettingsPage";
import { SignupPage } from "../features/auth/pages/SignupPage";
import { UpdatePasswordPage } from "../features/auth/pages/UpdatePasswordPage";
// Feed e template do portfólio são baixados sob demanda.
const FeedPage = lazy(() =>
  import("../features/feed/pages/FeedPage").then((module) => ({ default: module.FeedPage })),
);
const GenericTemplate = lazy(() =>
  import("../features/portfolio/templates/generic").then((module) => ({
    default: module.GenericTemplate,
  })),
);

const Private = ({ children }: { children: ReactNode }) => {
  const { authenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <Loading />;
  }
  if (!authenticated) {
    // O destino original vai no state da rota (sem localStorage) e o
    // login volta para ele após autenticar. A mensagem explica o
    // redirecionamento na tela de login.
    return (
      <Navigate
        to="/signin"
        replace
        state={{
          from: `${location.pathname}${location.search}`,
          message:
            location.pathname === "/feed"
              ? "Faça login para acessar a comunidade."
              : "Faça login para continuar.",
        }}
      />
    );
  }
  return <>{children}</>;
};

export const MyRoutes = () => {
  return (
    <QueryClientProvider client={queryClient}>
    <Router>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            {/* Rotas públicas */}
            <Route path="/" element={<HomePage />} />
            <Route path="/signin" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/forgot" element={<ForgotPage />} />
            <Route
              path="/reset-password/:token"
              element={<UpdatePasswordPage />}
            />

            {/* Rota privada */}
            <Route
              path="/feed"
              element={
                <Private>
                  <Suspense fallback={<Loading />}>
                    <FeedPage />
                  </Suspense>
                </Private>
              }
            />

            {/* Conta: antes da rota dinâmica /:username */}
            <Route
              path="/profile"
              element={
                <Private>
                  <ProfilePage />
                </Private>
              }
            />
            <Route
              path="/settings"
              element={
                <Private>
                  <SettingsPage />
                </Private>
              }
            />

            {/* Editor do portfólio do usuário logado (/test é alias legado) */}
            <Route
              path="/editor"
              element={
                <Private>
                  <Suspense fallback={<Loading />}>
                    <GenericTemplate editable />
                  </Suspense>
                </Private>
              }
            />
            <Route
              path="/test"
              element={
                <Private>
                  <Suspense fallback={<Loading />}>
                    <GenericTemplate editable />
                  </Suspense>
                </Private>
              }
            />

            {/*
              Portfólio público: /:username, somente leitura, com os
              dados daquele usuário (GET /templates/by-username/:username).
              Fica depois das rotas estáticas para não capturá-las.
            */}
            <Route path="/:username" element={<Suspense fallback={<Loading />}><GenericTemplate /></Suspense>} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </Router>
    </QueryClientProvider>
  );
};
