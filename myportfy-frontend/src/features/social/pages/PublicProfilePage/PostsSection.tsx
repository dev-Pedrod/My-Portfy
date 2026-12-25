import { VirtualPostList } from '../../../feed/components/VirtualPostList';
import { ImpressionsProvider } from '../../../feed/impressions/ImpressionsContext';
import { PostSkeleton } from '../../../../shared/ui/Skeleton';
import type { Post } from '../../../feed/types/post';
import * as Styled from './styles';

type PostsSectionProps = {
  displayName: string;
  posts: Post[];
  isLoading: boolean;
  showAll: boolean;
  hasMorePosts: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onShowAll: () => void;
  onLoadMore: () => void;
  onRefresh: () => void;
};

/** Lista de publicações do perfil, com prévia e carregar mais. */
export const PostsSection = ({
  displayName,
  posts,
  isLoading,
  showAll,
  hasMorePosts,
  hasNextPage,
  isFetchingNextPage,
  onShowAll,
  onLoadMore,
  onRefresh,
}: PostsSectionProps) => (
  <>
    <Styled.SectionTitle>Posts</Styled.SectionTitle>
    <Styled.PostList aria-label={`Publicações de ${displayName}`}>
      {isLoading && posts.length === 0 && <PostSkeleton count={2} />}
      {posts.length === 0 && !isLoading && (
        <Styled.Message>Nenhuma publicação por aqui ainda.</Styled.Message>
      )}
      <ImpressionsProvider>
        <VirtualPostList posts={posts} toggleUpdated={onRefresh} />
      </ImpressionsProvider>
      {!showAll && hasMorePosts && (
        <Styled.LoadMore type="button" onClick={onShowAll}>
          Ver todos os posts
        </Styled.LoadMore>
      )}
      {showAll && hasNextPage && (
        <Styled.LoadMore
          type="button"
          disabled={isFetchingNextPage}
          onClick={onLoadMore}
        >
          {isFetchingNextPage ? 'Carregando...' : 'Carregar mais posts'}
        </Styled.LoadMore>
      )}
    </Styled.PostList>
  </>
);
