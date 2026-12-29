import { lazy, Suspense, type ReactNode } from 'react';
import {
  BrowserRouter as Router,
  Navigate,
  Route,
  Routes,
  useLocation,
  useParams,
} from 'react-router-dom';

import { QueryClientProvider } from '@tanstack/react-query';

import { Loading } from '../shared/ui/Loading';
import { isReservedUsername } from '../shared/lib/reserved-usernames';
import { validateUsername } from '../shared/lib/validation';
import {
  pageScrollKey,
  useScrollToTopOnPageChange,
} from './layout/useScrollToTopOnPageChange';
import { AuthProvider } from '../features/auth/components/AuthProvider';
import { isVoluntaryLogout } from '../features/auth/store';
import { ReactionQueueProvider } from '../features/engagement/reactions/ReactionQueueContext';
import { FollowQueueProvider } from '../features/social/follows/FollowQueueContext';
import { useAuth } from '../features/auth/hooks/useAuth';
import { ToastProvider } from '../shared/ui/toast';
import { queryClient } from '../shared/api/query-client';
import { HomePage } from './HomePage';
// Páginas fora da home são baixadas sob demanda.
const ForgotPage = lazy(() =>
  import('../features/auth/pages/ForgotPage').then((module) => ({
    default: module.ForgotPage,
  })),
);
const ReactivatePage = lazy(() =>
  import('../features/auth/pages/ReactivatePage').then((module) => ({
    default: module.ReactivatePage,
  })),
);
const ReactivateConfirmPage = lazy(() =>
  import('../features/auth/pages/ReactivateConfirmPage').then((module) => ({
    default: module.ReactivateConfirmPage,
  })),
);
const ConfirmEmailPage = lazy(() =>
  import('../features/auth/pages/ConfirmEmailPage').then((module) => ({
    default: module.ConfirmEmailPage,
  })),
);
const EmailChangeReleasePage = lazy(() =>
  import('../features/auth/pages/EmailChangeReleasePage').then((module) => ({
    default: module.EmailChangeReleasePage,
  })),
);
const ConfirmNewEmailPage = lazy(() =>
  import('../features/auth/pages/ConfirmNewEmailPage').then((module) => ({
    default: module.ConfirmNewEmailPage,
  })),
);
const LoginPage = lazy(() =>
  import('../features/auth/pages/LoginPage').then((module) => ({
    default: module.LoginPage,
  })),
);
const SignupPage = lazy(() =>
  import('../features/auth/pages/SignupPage').then((module) => ({
    default: module.SignupPage,
  })),
);
const UpdatePasswordPage = lazy(() =>
  import('../features/auth/pages/UpdatePasswordPage').then((module) => ({
    default: module.UpdatePasswordPage,
  })),
);
const FeedPage = lazy(() =>
  import('../features/feed/pages/FeedPage').then((module) => ({
    default: module.FeedPage,
  })),
);
const SearchPage = lazy(() =>
  import('../features/search/pages/SearchPage').then((module) => ({
    default: module.SearchPage,
  })),
);
const PostDetailModal = lazy(() =>
  import('../features/feed/components/PostDetailModal').then((module) => ({
    default: module.PostDetailModal,
  })),
);
const SavedPage = lazy(() =>
  import('../features/feed/pages/SavedPage').then((module) => ({
    default: module.SavedPage,
  })),
);
const PublicProfilePage = lazy(() =>
  import('../features/social/pages/PublicProfilePage').then((module) => ({
    default: module.PublicProfilePage,
  })),
);
const ModerationPage = lazy(() =>
  import('../features/moderation/pages/ModerationPage').then((module) => ({
    default: module.ModerationPage,
  })),
);
const GenericTemplate = lazy(() =>
  import('../features/portfolio/templates/generic').then((module) => ({
    default: module.GenericTemplate,
  })),
);
const NotFoundPage = lazy(() =>
  import('./NotFoundPage').then((module) => ({
    default: module.NotFoundPage,
  })),
);

const OwnProfileRedirect = ({ tab }: { tab?: string }) => {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loading />;
  if (!user)
    return (
      <Navigate
        to="/signin"
        replace
        state={{ message: 'Faça login para continuar.' }}
      />
    );
  // Preserva o retorno do login social (?external=...) até a aba final.
  const query = new URLSearchParams();
  if (tab) query.set('aba', tab);
  const external = new URLSearchParams(location.search).get('external');
  if (external) query.set('external', external);
  // Preserva a intenção de abrir uma seção da aba (ex.: a troca de
  // e-mail pedida pelo aviso de confirmação, #1071); quem consome
  // limpa o marcador ao chegar.
  const abrir = new URLSearchParams(location.search).get('abrir');
  if (abrir) query.set('abrir', abrir);
  const suffix = query.toString() ? `?${query}` : '';
  return (
    <Navigate to={`/u/${encodeURIComponent(user.username)}${suffix}`} replace />
  );
};

/**
 * Link legado do portfólio: antes de `/p/:username`, o portfólio
 * público morava na raiz (`/:username`) e links compartilhados por aí
 * usam esse formato. Um segmento que pode ser nome de usuário
 * (formato e comprimento válidos — a régua do cadastro em
 * `validateUsername`, 3 a 16 — e não reservado) redireciona para a
 * rota nova; o resto — termo reservado do produto (`/privacy`,
 * `/termos`...), texto fora do formato de username ou fora do
 * comprimento possível (`/ab`, 17+ caracteres) — nunca foi portfólio
 * de ninguém e cai na página 404 padrão, sem consultar a API.
 * O segmento é aparado uma vez e a decisão e o redirect usam esse
 * mesmo valor: URL artesanal com espaço codificado nas pontas
 * (`/abc%20`) não escapa da régua nem leva o espaço para `/p/`
 * (#985).
 */
const LegacyPortfolioRedirect = () => {
  const { username } = useParams();
  const segment = (username ?? '').trim();
  if (isReservedUsername(segment) || validateUsername(segment) !== null) {
    return (
      <Suspense fallback={<Loading />}>
        <NotFoundPage />
      </Suspense>
    );
  }
  return <Navigate to={`/p/${encodeURIComponent(segment)}`} replace />;
};

const Private = ({ children }: { children: ReactNode }) => {
  const { authenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <Loading />;
  }
  if (!authenticated) {
    // Na transição do logout voluntário a guarda não grava o
    // retorno: a sessão caiu com a pessoa ainda nesta rota, mas ela
    // não tentou acessá-la sem login (#1067).
    if (isVoluntaryLogout()) {
      return <Navigate to="/signin" replace />;
    }
    // O destino original vai no state da rota (sem localStorage) e o
    // login volta para ele após autenticar. A mensagem explica o
    // redirecionamento na tela de login.
    return (
      <Navigate
        to="/signin"
        replace
        state={{
          from: `${location.pathname}${location.search}`,
          message: 'Faça login para continuar.',
        }}
      />
    );
  }
  return <>{children}</>;
};

const GuestOnly = ({ children }: { children: ReactNode }) => {
  const { authenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <Loading />;
  }
  if (authenticated) {
    // Quem já tem sessão não fica no formulário de login/cadastro:
    // volta ao destino que a guarda guardou (state.from) ou ao feed.
    // Sem isto, o retorno do login social prendia a pessoa logada na
    // tela de login quando a guarda decidia antes da reconciliação
    // da sessão (#641). O destino nunca é a própria tela de
    // login/cadastro, para não criar laço de redirecionamento.
    const from = (location.state as { from?: string } | null)?.from;
    const target =
      from && from !== '/signin' && from !== '/signup' ? from : '/feed';
    return <Navigate to={target} replace />;
  }
  return <>{children}</>;
};

const AppRoutes = () => {
  const location = useLocation();
  const { authenticated, user } = useAuth();
  // Modal de publicação: /post/:id abre sobre a tela de fundo, que
  // continua montada (rolagem preservada). Sem fundo (URL direta), o
  // fundo é o feed.
  const background = (location.state as { background?: typeof location } | null)
    ?.background;
  // O detalhe aceita o identificador público (UUID, formato dos links
  // desde a #474/#502) e o numérico legado; a API resolve os dois.
  const isPostDetail = /^\/post\/[\w-]+$/.test(location.pathname);
  const backgroundLocation =
    background ??
    (isPostDetail ? { ...location, pathname: '/feed' } : location);
  // Trocar de página abre a página nova no topo (#841). A chave é
  // a página de fundo: abrir/fechar o modal do post não muda o
  // fundo, então a rolagem dele se preserva. O grupo do perfil
  // (as abas e os atalhos /profile e /settings) é uma página só
  // para a rolagem (#1069).
  useScrollToTopOnPageChange(
    pageScrollKey(backgroundLocation.pathname, user?.username),
  );
  return (
    <>
      <Routes location={backgroundLocation}>
        {/* Rotas públicas */}
        <Route path="/" element={<HomePage />} />
        <Route
          path="/signin"
          element={
            <GuestOnly>
              <Suspense fallback={<Loading />}>
                <LoginPage />
              </Suspense>
            </GuestOnly>
          }
        />
        <Route
          path="/signup"
          element={
            <GuestOnly>
              <Suspense fallback={<Loading />}>
                <SignupPage />
              </Suspense>
            </GuestOnly>
          }
        />
        <Route
          path="/forgot"
          element={
            <Suspense fallback={<Loading />}>
              <ForgotPage />
            </Suspense>
          }
        />
        <Route
          path="/reativar-conta"
          element={
            <Suspense fallback={<Loading />}>
              <ReactivatePage />
            </Suspense>
          }
        />
        <Route
          path="/reativar-conta/confirmar"
          element={
            <Suspense fallback={<Loading />}>
              <ReactivateConfirmPage />
            </Suspense>
          }
        />
        <Route
          path="/confirmar-email/:token"
          element={
            <Suspense fallback={<Loading />}>
              <ConfirmEmailPage />
            </Suspense>
          }
        />
        <Route
          path="/confirmar-troca-email/:token"
          element={
            <Suspense fallback={<Loading />}>
              <EmailChangeReleasePage />
            </Suspense>
          }
        />
        <Route
          path="/confirmar-novo-email/:token"
          element={
            <Suspense fallback={<Loading />}>
              <ConfirmNewEmailPage />
            </Suspense>
          }
        />
        <Route
          path="/reset-password/:token"
          element={
            <Suspense fallback={<Loading />}>
              <UpdatePasswordPage />
            </Suspense>
          }
        />

        {/* Comunidade: leitura só com login desde a #598/#601. */}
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

        {/* Busca global: antes da rota dinâmica /:username */}
        <Route
          path="/busca"
          element={
            <Private>
              <Suspense fallback={<Loading />}>
                <SearchPage />
              </Suspense>
            </Private>
          }
        />

        {/* Conta: antes da rota dinâmica /:username */}
        <Route path="/profile" element={<OwnProfileRedirect tab="editar" />} />
        <Route
          path="/settings"
          element={<OwnProfileRedirect tab="configuracoes" />}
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

        {/* Salvos: posts favoritados, só do dono */}
        <Route
          path="/salvos"
          element={
            <Private>
              <Suspense fallback={<Loading />}>
                <SavedPage />
              </Suspense>
            </Private>
          }
        />

        {/* Moderação: fila de denúncias, só admin (back rejeita os demais) */}
        <Route
          path="/moderacao"
          element={
            <Private>
              <Suspense fallback={<Loading />}>
                <ModerationPage />
              </Suspense>
            </Private>
          }
        />

        {/* Perfil social: /u/:username (posts e interações), só com login */}
        <Route
          path="/u/:username"
          element={
            <Private>
              <Suspense fallback={<Loading />}>
                <PublicProfilePage />
              </Suspense>
            </Private>
          }
        />

        {/*
              Portfólio público: /p/:username, somente leitura, com os
              dados daquele usuário (GET /templates/by-username/:username).
            */}
        <Route
          path="/p/:username"
          element={
            <Suspense fallback={<Loading />}>
              <GenericTemplate />
            </Suspense>
          }
        />

        {/*
              Legado: /:username era o portfólio antes de /p/:username.
              Redireciona o que pode ser username; o resto é 404 padrão.
            */}
        <Route path="/:username" element={<LegacyPortfolioRedirect />} />

        {/* Qualquer outro endereço: a página 404 padrão do produto. */}
        <Route
          path="*"
          element={
            <Suspense fallback={<Loading />}>
              <NotFoundPage />
            </Suspense>
          }
        />
      </Routes>
      {isPostDetail && authenticated && (
        <Routes>
          <Route
            path="/post/:id"
            element={
              <Suspense fallback={<Loading />}>
                <PostDetailModal />
              </Suspense>
            }
          />
        </Routes>
      )}
    </>
  );
};

export const MyRoutes = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <ToastProvider>
          <AuthProvider>
            <ReactionQueueProvider>
              <FollowQueueProvider>
                <AppRoutes />
              </FollowQueueProvider>
            </ReactionQueueProvider>
          </AuthProvider>
        </ToastProvider>
      </Router>
    </QueryClientProvider>
  );
};
