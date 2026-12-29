import { useEffect, useRef, useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';

import wishlistArt from '../../../../assets/images/wishlist.svg';
import wishlistArtDark from '../../../../assets/images/wishlist-dark.svg';
import { getFavorites } from '../../api/favorites';
import { Post as PostComponent } from '../../components/PostComponent';
import { PostSkeleton } from '../../../../shared/ui/Skeleton';
import { useThemedArt } from '../../../../shared/ui/ThemedArt';
import { Navbar } from '../../../../routes/layout/Navbar';
import { Sidebar } from '../../../../routes/layout/Sidebar';
import * as Styled from './styles';

/** Salvos: posts favoritados, privados, paginados por scroll. */
export const SavedPage = () => {
  const [dropdown, setDropdown] = useState(false);
  const [sidebar, setSidebar] = useState(false);
  const emptyArt = useThemedArt(wishlistArt, wishlistArtDark);
  const query = useInfiniteQuery({
    queryKey: ['favorites'],
    queryFn: ({ pageParam }) => getFavorites(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    staleTime: 30_000,
  });
  const sentinelRef = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;

  useEffect(() => {
    document.title = 'Salvos | MyPortfy';
  }, []);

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

  const posts = query.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <>
      <Navbar
        toggle={() => setDropdown((value) => !value)}
        isOpen={dropdown}
        showSidebar={() => setSidebar((value) => !value)}
      />
      <Sidebar isOpen={sidebar} toggle={() => setSidebar((value) => !value)} />
      <Styled.Page>
        <h1>Salvos</h1>
        <Styled.Subtitle>
          Posts que você salvou para ler depois. Só você vê esta lista.
        </Styled.Subtitle>
        {query.isLoading ? (
          <PostSkeleton count={3} />
        ) : query.isError ? (
          <Styled.Message>
            Não foi possível carregar seus salvos.
          </Styled.Message>
        ) : posts.length === 0 ? (
          <Styled.EmptyState>
            <Styled.EmptyIllustration
              src={emptyArt}
              alt=""
              aria-hidden="true"
            />
            <Styled.EmptyText>
              Nenhum post salvo ainda. Use o marcador em uma publicação para
              guardá-la aqui.
            </Styled.EmptyText>
            <Styled.ExploreLink to="/feed">Explorar o feed</Styled.ExploreLink>
          </Styled.EmptyState>
        ) : (
          <Styled.List aria-label="Posts salvos">
            {posts.map((post) => (
              <PostComponent
                key={post.publicId}
                props={post}
                toggleUpdated={() => void query.refetch()}
              />
            ))}
            {query.hasNextPage && (
              <Styled.LoadMore
                type="button"
                disabled={query.isFetchingNextPage}
                onClick={() => void query.fetchNextPage()}
              >
                {query.isFetchingNextPage
                  ? 'Carregando...'
                  : 'Carregar mais salvos'}
              </Styled.LoadMore>
            )}
          </Styled.List>
        )}
        <div ref={sentinelRef} aria-hidden="true" />
      </Styled.Page>
    </>
  );
};
