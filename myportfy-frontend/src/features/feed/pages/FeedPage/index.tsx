import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';

import { ErrorState } from '../../../../shared/ui/ErrorState';
import { PostSkeleton } from '../../../../shared/ui/Skeleton';
import { Navbar } from '../../../../routes/layout/Navbar';
import { VirtualPostList } from '../../components/VirtualPostList';
import { ImpressionsProvider } from '../../impressions/ImpressionsContext';
import { PostInputComponent } from '../../components/PostInput';
import { Sidebar } from '../../../../routes/layout/Sidebar';
import { useAuth } from '../../../auth';
import { EmailConfirmationNotice } from '../../../auth/components/EmailConfirmationNotice';
import {
  useFeed,
  useInvalidateFeed,
  type FeedScope,
  type FeedSort,
} from '../../hooks/useFeed';
import { getAllPosts } from '../../api/posts';
import { FollowButton } from '../../../social';
import { useQuery } from '@tanstack/react-query';
import { resolveAvatarUrl } from '../../../../shared/lib/avatar';
import { ProfileLink } from '../../../../shared/ui/ProfileLink';
import { useMobileViewport } from '../../../../shared/ui/useMobileViewport';
import * as Styled from './styles';
import { EmptyFollowing } from './EmptyFollowing';
import {
  useDiscoverFallback,
  useSuggestedAuthors,
} from './useSuggestedAuthors';
import { FilterBar } from './FilterBar';
import { ProfileCard } from './ProfileCard';
import { RightColumn } from './RightColumn';

export const FeedPage = () => {
  const { user } = useAuth();
  // Corte de layout do feed (820px, o mesmo das media queries de
  // styles.ts): no celular o cartão do perfil nem monta (#974) —
  // os destinos dele vivem no menu (drawer da Sidebar).
  const isMobile = useMobileViewport('(max-width: 820px)');
  const [showForm, setShowForm] = useState(false);
  const [dropdown, setDropdown] = useState(false);
  const [sidebar, setSidebar] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  // A barra inferior de outra página leva ao feed com o composer aberto.
  useEffect(() => {
    if ((location.state as { compose?: boolean } | null)?.compose) {
      setShowForm(true);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location, navigate]);

  // Link direto de post sem foto no PC (#1109): o detalhe não
  // abre; a rota cai aqui com o id do post e o feed rola até ele.
  const [scrollTargetPostId, setScrollTargetPostId] = useState<string | null>(
    null,
  );
  useEffect(() => {
    const target = (location.state as { scrollToPostId?: string } | null)
      ?.scrollToPostId;
    if (target) {
      setScrollTargetPostId(target);
      navigate(location.pathname + location.search, {
        replace: true,
        state: null,
      });
    }
  }, [location, navigate]);

  const categoryFilter = searchParams.get('category') ?? undefined;
  // Escopo na URL (/feed?scope=following); sem parâmetro, vale a
  // preferência lembrada de quem está logado. Anônimo em Seguindo
  // vai ao login.
  const scopeParam = searchParams.get('scope');
  const scope: FeedScope =
    scopeParam === 'following' ||
    (scopeParam === null &&
      user !== null &&
      window.localStorage.getItem('my-portfy:feed-scope') === 'following')
      ? 'following'
      : 'general';
  const selectScope = (next: FeedScope) => {
    if (next === 'following' && !user) {
      navigate('/signin');
      return;
    }
    window.localStorage.setItem('my-portfy:feed-scope', next);
    const params = new URLSearchParams(searchParams);
    if (next === 'following') params.set('scope', 'following');
    else params.delete('scope');
    setSearchParams(params);
  };
  // Ordenação na URL (/feed?sort=relevant); sem parâmetro, vale a
  // preferência lembrada. Padrão ao entrar é mais recentes.
  const sortParam = searchParams.get('sort');
  const sort: FeedSort =
    sortParam === 'relevant' ||
    (sortParam === null &&
      window.localStorage.getItem('my-portfy:feed-sort') === 'relevant')
      ? 'relevant'
      : 'recent';
  const selectSort = (next: FeedSort) => {
    window.localStorage.setItem('my-portfy:feed-sort', next);
    const params = new URLSearchParams(searchParams);
    if (next === 'relevant') params.set('sort', 'relevant');
    else params.delete('sort');
    setSearchParams(params);
  };
  useEffect(() => {
    if (scope === 'following' && !user) {
      navigate('/signin', { replace: true });
    }
  }, [scope, user, navigate]);

  const toggleUpdated = useInvalidateFeed();
  const {
    data,
    isPending: loading,
    isError,
    error,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useFeed(
    '',
    categoryFilter,
    scope,
    scope === 'general' || Boolean(user),
    sort,
  );
  // Scroll infinito igual ao das notificações e dos Salvos: a
  // sentinela no fim da lista busca a próxima página sozinha; o
  // botão "Carregar mais" fica como reserva.
  const sentinelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasNextPage) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (
          entries.some((entry) => entry.isIntersecting) &&
          !isFetchingNextPage
        ) {
          void fetchNextPage();
        }
      },
      { rootMargin: '320px' },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  // Sugestões só para o feed Seguindo vazio: autores recentes do Geral.
  const followingEmpty =
    scope === 'following' &&
    data !== undefined &&
    data.pages.every((item) => item.content.length === 0);
  const suggestionsQuery = useQuery({
    queryKey: ['feed', 'suggestions'],
    queryFn: () => getAllPosts({ scope: 'general', size: 20 }),
    enabled: followingEmpty && Boolean(user),
    staleTime: 60_000,
  });
  const page = useMemo(() => {
    const seen = new Set<string | undefined>();
    const content = (data?.pages ?? [])
      .flatMap((item) => item.content)
      .filter((post) => {
        if (post.publicId !== undefined && seen.has(post.publicId))
          return false;
        seen.add(post.publicId);
        return true;
      });
    return { content };
  }, [data]);
  // 401 é tratado pelo cliente HTTP (encerra a sessão); aqui só o
  // erro de carregamento (isError) vira o ErrorState na tela
  // (#1054). A leitura não exige mais e-mail confirmado (#1057):
  // quem não confirmou vê o feed normalmente, com o aviso
  // amigável por cima do conteúdo.
  useEffect(() => {
    document.title = 'Comunidade | MyPortfy';
  }, []);

  const visiblePosts = page?.content ?? [];

  // Sugestões de criadores (#935): autores dos posts da fonte do
  // escopo (no Seguindo vazio, os recentes do Geral), sem o
  // próprio usuário e sem quem ele já segue.
  const suggestionSource =
    scope === 'following'
      ? (suggestionsQuery.data?.content ?? [])
      : (page?.content ?? []);
  const suggestedAuthors = useSuggestedAuthors(
    suggestionSource,
    user?.username,
  );

  // Reserva da derivação (#1061): com a derivação vazia e a fonte
  // do escopo já carregada, o cartão busca criadores fora do feed.
  // No Geral a fonte é o próprio feed; no Seguindo vazio, a busca
  // dos recentes do Geral que alimenta a derivação. A chamada
  // nunca corre em paralelo com a fonte nem completa lista
  // parcial — e sem ninguém nem na reserva, vale a mensagem de
  // reserva de cada superfície.
  const suggestionSourceLoaded =
    scope === 'following' && followingEmpty
      ? suggestionsQuery.data !== undefined
      : data !== undefined;
  const discoveredAuthors = useDiscoverFallback(
    Boolean(user) && suggestedAuthors.length === 0 && suggestionSourceLoaded,
  );
  const cardAuthors =
    suggestedAuthors.length > 0 ? suggestedAuthors : discoveredAuthors;

  const topCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const post of page?.content ?? []) {
      for (const category of post.categories ?? []) {
        counts.set(category.name, (counts.get(category.name) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [page]);

  // Carga inicial do feed: a casca renderiza e a região da lista
  // mostra o skeleton (#636) — sem tela cheia de carregamento.
  return (
    <>
      <Navbar
        toggle={() => setDropdown((value) => !value)}
        isOpen={dropdown}
        showSidebar={() => setSidebar((value) => !value)}
        onNewPost={() => setShowForm(true)}
      />
      <Sidebar isOpen={sidebar} toggle={() => setSidebar((value) => !value)} />

      <Styled.Main>
        <Styled.Layout>
          {!isMobile && <ProfileCard user={user} />}

          <Styled.CenterColumn>
            <FilterBar
              scope={scope}
              sort={sort}
              onSelectScope={selectScope}
              onSelectSort={selectSort}
            />

            {categoryFilter && (
              <Styled.FeedMessage>
                Filtrando por #{categoryFilter}{' '}
                <button type="button" onClick={() => setSearchParams({})}>
                  Limpar filtro
                </button>
              </Styled.FeedMessage>
            )}
            <PostInputComponent
              showForm={showForm}
              toggle={() => setShowForm((value) => !value)}
            />

            <EmailConfirmationNotice />
            {isError && (
              <ErrorState
                message="Não foi possível carregar o feed."
                onRetry={() => void refetch()}
              />
            )}
            {!isError &&
              !loading &&
              page?.content.length === 0 &&
              scope === 'general' && (
                <Styled.FeedMessage>
                  Nenhum post por aqui ainda. Que tal publicar o primeiro?
                </Styled.FeedMessage>
              )}
            {!isError &&
              !loading &&
              page?.content.length === 0 &&
              scope === 'following' && (
                <EmptyFollowing suggestedAuthors={cardAuthors} />
              )}
            {!isError &&
              page !== undefined &&
              page.content.length > 0 &&
              visiblePosts.length === 0 && (
                <Styled.FeedMessage>
                  Nenhuma publicação encontrada para esse filtro.
                </Styled.FeedMessage>
              )}

            {loading && <PostSkeleton count={3} />}
            <ImpressionsProvider>
              <VirtualPostList
                posts={visiblePosts}
                toggleUpdated={toggleUpdated}
                scrollToPostId={scrollTargetPostId}
                onScrollToHandled={() => setScrollTargetPostId(null)}
              />
            </ImpressionsProvider>
            <div ref={sentinelRef} />
            {isFetchingNextPage && <PostSkeleton count={1} />}
            {hasNextPage && !isFetchingNextPage && (
              <Styled.FeedMessage>
                <button type="button" onClick={() => void fetchNextPage()}>
                  Carregar mais
                </button>
              </Styled.FeedMessage>
            )}
          </Styled.CenterColumn>

          <RightColumn
            topCategories={topCategories}
            suggestedAuthors={cardAuthors}
            onSelectCategory={(name) =>
              navigate(`/busca?q=${encodeURIComponent(name)}&type=posts`)
            }
          />
        </Styled.Layout>
      </Styled.Main>
    </>
  );
};
