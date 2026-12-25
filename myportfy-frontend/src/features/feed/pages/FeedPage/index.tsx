import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';

import { Loading } from '../../../../shared/ui/Loading';
import { Navbar } from '../../../../routes/layout/Navbar';
import { Post as PostComponent } from '../../components/PostComponent';
import { ImpressionsProvider } from '../../impressions/ImpressionsContext';
import { PostInputComponent } from '../../components/PostInput';
import { Sidebar } from '../../../../routes/layout/Sidebar';
import { useAuth } from '../../../auth';
import {
  useFeed,
  useInvalidateFeed,
  type FeedScope,
  type FeedSort,
} from '../../hooks/useFeed';
import { getAllPosts } from '../../api/posts';
import { FollowButton } from '../../../social';
import { getTopComments } from '../../../engagement';
import { useQuery } from '@tanstack/react-query';
import type { Post } from '../../types/post';
import { resolveAvatarUrl } from '../../../../shared/lib/avatar';
import { ProfileLink } from '../../../../shared/ui/ProfileLink';
import * as Styled from './styles';
import { EmptyFollowing } from './EmptyFollowing';
import { FilterBar } from './FilterBar';
import { ProfileCard } from './ProfileCard';
import { RightColumn } from './RightColumn';

export const FeedPage = () => {
  const { user } = useAuth();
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
  // erro de carregamento vira mensagem na tela.
  const loadError = isError
    ? 'Não foi possível carregar o feed. Tente novamente.'
    : null;

  useEffect(() => {
    document.title = 'Comunidade | MyPortfy';
  }, []);

  const visiblePosts = page?.content ?? [];
  // Prévia do comentário mais relevante: 1 requisição em lote para a
  // página inteira (sem N+1 e sem inchar a projeção do feed).
  const topCommentIds = visiblePosts
    .filter(
      (post) => (post.commentCount ?? 0) > 0 && post.publicId !== undefined,
    )
    .map((post) => post.publicId as string);
  const topCommentsQuery = useQuery({
    queryKey: ['feed', 'top-comments', topCommentIds.join(',')],
    queryFn: () => getTopComments(topCommentIds),
    enabled: topCommentIds.length > 0,
    staleTime: 30_000,
  });

  const suggestedAuthors = useMemo(() => {
    const seen = new Map<string, NonNullable<Post['author']>>();
    const source =
      scope === 'following'
        ? (suggestionsQuery.data?.content ?? [])
        : (page?.content ?? []);
    for (const post of source) {
      const author = post.author;
      if (author?.username && author.username !== user?.username) {
        seen.set(author.username, author);
      }
    }
    return [...seen.values()].slice(0, 5);
  }, [page, scope, suggestionsQuery.data, user?.username]);

  const topCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const post of page?.content ?? []) {
      for (const category of post.categories ?? []) {
        counts.set(category.name, (counts.get(category.name) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [page]);

  if (loading) {
    return <Loading />;
  }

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
          <ProfileCard user={user} />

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

            {loadError && (
              <Styled.FeedMessage role="alert">{loadError}</Styled.FeedMessage>
            )}
            {!loadError &&
              page?.content.length === 0 &&
              scope === 'general' && (
                <Styled.FeedMessage>
                  Nenhum post por aqui ainda. Que tal publicar o primeiro?
                </Styled.FeedMessage>
              )}
            {!loadError &&
              page?.content.length === 0 &&
              scope === 'following' && (
                <EmptyFollowing suggestedAuthors={suggestedAuthors} />
              )}
            {!loadError &&
              page !== undefined &&
              page.content.length > 0 &&
              visiblePosts.length === 0 && (
                <Styled.FeedMessage>
                  Nenhuma publicação encontrada para esse filtro.
                </Styled.FeedMessage>
              )}

            <ImpressionsProvider>
              <Styled.Grid>
                {visiblePosts.map((post) => (
                  <PostComponent
                    key={post.publicId}
                    props={post}
                    toggleUpdated={toggleUpdated}
                    topComment={
                      post.publicId !== undefined
                        ? (topCommentsQuery.data?.[post.publicId] ?? null)
                        : null
                    }
                  />
                ))}
              </Styled.Grid>
            </ImpressionsProvider>
            <div ref={sentinelRef} />
            {hasNextPage && (
              <Styled.FeedMessage>
                <button
                  type="button"
                  disabled={isFetchingNextPage}
                  onClick={() => void fetchNextPage()}
                >
                  {isFetchingNextPage ? 'Carregando...' : 'Carregar mais'}
                </button>
              </Styled.FeedMessage>
            )}
          </Styled.CenterColumn>

          <RightColumn
            topCategories={topCategories}
            suggestedAuthors={suggestedAuthors}
            onSelectCategory={(name) =>
              navigate(`/busca?q=${encodeURIComponent(name)}&type=posts`)
            }
          />
        </Styled.Layout>
      </Styled.Main>
    </>
  );
};
