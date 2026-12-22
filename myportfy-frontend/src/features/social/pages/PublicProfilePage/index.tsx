import { useEffect, useRef, useState } from 'react';
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { FaBolt, FaCommentAlt, FaUserPlus } from 'react-icons/fa';

import { resolveAvatarUrl } from '../../../../shared/lib/avatar';
import { timeDifference } from '../../../../shared/lib/time-difference';
import { queryKeys } from '../../../../shared/api/query-keys';
import { getApiStatus } from '../../../../shared/api/api-error';
import { Post as PostComponent } from '../../../feed/components/PostComponent';
import { ProfileLink } from '../../../../shared/ui/ProfileLink';
import { TopCommentPreview } from '../../../engagement/components/TopCommentPreview';
import { Navbar } from '../../../../routes/layout/Navbar';
import { Sidebar } from '../../../../routes/layout/Sidebar';
import { AuthorMenu } from '../../components/AuthorMenu';
import { FollowButton } from '../../components/FollowButton';
import { FollowListDialog } from '../../components/FollowListDialog';
import {
  useProfileActivity,
  useProfilePosts,
  usePublicProfile,
} from '../../hooks/usePublicProfile';
import type { FollowListKind, UserActivity } from '../../types';
import { ProfilePage } from '../../../profile/pages/ProfilePage';
import { SettingsPage } from '../../../profile/pages/SettingsPage';
import * as Styled from './styles';
import { ActivityList } from './ActivityList';
import { PostsSection } from './PostsSection';
import { ProfileHeader } from './ProfileHeader';
import { ProfileTabs } from './ProfileTabs';

function activityText(activity: UserActivity) {
  if (activity.type === 'FOLLOW') {
    return (
      <>
        Começou a seguir{' '}
        {activity.targetUsername ? (
          <ProfileLink username={activity.targetUsername}>
            {activity.targetFullName ?? `@${activity.targetUsername}`}
          </ProfileLink>
        ) : (
          'alguém'
        )}
      </>
    );
  }
  const verb = activity.type === 'REACTION' ? 'Reagiu a' : 'Comentou em';
  return (
    <>
      {verb}{' '}
      {activity.postId ? (
        <Link to={`/post/${activity.postId}`}>
          {activity.postTitle?.trim() || 'uma publicação'}
        </Link>
      ) : (
        'uma publicação'
      )}
    </>
  );
}

const activityIcon = (type: UserActivity['type']) => {
  if (type === 'FOLLOW') return <FaUserPlus aria-hidden="true" />;
  if (type === 'COMMENT') return <FaCommentAlt aria-hidden="true" />;
  return <FaBolt aria-hidden="true" />;
};

/**
 * Perfil público social em /u/:username: navbar do app com voltar,
 * cabeçalho com contadores, Seguir e Ver portfólio, e Posts e
 * Interações na mesma página, em prévia com carregar mais.
 * O portfólio continua em /:username.
 */
export const PublicProfilePage = () => {
  const { username = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const profile = usePublicProfile(username);
  const [dropdown, setDropdown] = useState(false);
  const [sidebar, setSidebar] = useState(false);
  const [showAllPosts, setShowAllPosts] = useState(false);
  const [showAllActivities, setShowAllActivities] = useState(false);
  const [listKind, setListKind] = useState<FollowListKind | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('aba') ?? 'publicacoes';
  const sentinelRef = useRef<HTMLDivElement>(null);

  const data = profile.data;
  const showActivity = Boolean(
    data && data.postsVisible && (data.showInteractions || data.isMe),
  );
  const postsQuery = useProfilePosts(
    username,
    showAllPosts && Boolean(data?.postsVisible),
  );
  const activityQuery = useProfileActivity(username, showActivity);

  useEffect(() => {
    setShowAllPosts(false);
  }, [username]);

  useEffect(() => {
    if (data) {
      document.title = `${data.fullName ?? `@${data.username}`} (@${data.username}) | MyPortfy`;
    }
  }, [data]);

  const { hasNextPage, isFetchingNextPage, fetchNextPage } = postsQuery;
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
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, showAllPosts]);

  const shell = (content: React.ReactNode) => (
    <>
      <Navbar
        toggle={() => setDropdown((value) => !value)}
        isOpen={dropdown}
        showSidebar={() => setSidebar((value) => !value)}
      />
      <Sidebar isOpen={sidebar} toggle={() => setSidebar((value) => !value)} />
      <Styled.Page>{content}</Styled.Page>
    </>
  );

  if (profile.isLoading && !data) {
    return shell(<Styled.Message>Carregando perfil...</Styled.Message>);
  }
  // Falha transitória (rede/5xx) não é perfil inexistente: só 404
  // mostra "não existe". Com dado já carregado, ele continua na
  // tela mesmo se uma atualização posterior falhar.
  if (!data) {
    if (getApiStatus(profile.error) === 404) {
      return shell(
        <Styled.Message>
          Não existe um perfil público para “{username}”. Confira o nome de
          usuário.
        </Styled.Message>,
      );
    }
    return shell(
      <Styled.Message role="alert">
        Não foi possível carregar o perfil agora.{' '}
        <button type="button" onClick={() => void profile.refetch()}>
          Tentar novamente
        </button>
      </Styled.Message>,
    );
  }

  const displayName = data.fullName ?? `@${data.username}`;
  const allPosts = postsQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const visiblePosts = showAllPosts ? allPosts : data.recentPosts;
  const allActivities =
    activityQuery.data?.pages.flatMap((page) => page.items) ?? [];
  // Interações da prévia são só em publicações: seguir fica fora (#369).
  const publicationActivities = allActivities.filter(
    (activity) => activity.type !== 'FOLLOW',
  );
  const activities = showAllActivities
    ? publicationActivities
    : publicationActivities.slice(0, 2);
  const refreshProfile = () => {
    void queryClient.invalidateQueries({
      queryKey: queryKeys.publicProfile(username),
    });
  };

  return shell(
    <>
      <ProfileHeader
        data={data}
        displayName={displayName}
        onShowFollowers={() => setListKind('followers')}
        onShowFollowing={() => setListKind('following')}
        onShowAllPosts={() => setShowAllPosts(true)}
        onChanged={refreshProfile}
      />

      {data.isMe && (
        <ProfileTabs
          tab={tab}
          onSelect={(next) =>
            setSearchParams(next === 'publicacoes' ? {} : { aba: next })
          }
        />
      )}

      {data.isMe && tab === 'editar' ? (
        <ProfilePage embedded />
      ) : data.isMe && tab === 'configuracoes' ? (
        <SettingsPage embedded />
      ) : !data.postsVisible ? (
        <Styled.Message>
          As publicações e interações deste perfil não estão visíveis para você.
          O portfólio público continua acessível pelo botão acima.
        </Styled.Message>
      ) : (
        <>
          <PostsSection
            displayName={displayName}
            posts={visiblePosts}
            isLoading={postsQuery.isLoading}
            showAll={showAllPosts}
            hasMorePosts={data.hasMorePosts}
            hasNextPage={postsQuery.hasNextPage}
            isFetchingNextPage={postsQuery.isFetchingNextPage}
            onShowAll={() => setShowAllPosts(true)}
            onLoadMore={() => void postsQuery.fetchNextPage()}
            onRefresh={refreshProfile}
          />
          {showActivity && (
            <ActivityList
              username={data.username}
              displayName={displayName}
              activities={activities}
              totalPublicationActivities={publicationActivities.length}
              isLoading={activityQuery.isLoading}
              showAll={showAllActivities}
              hasNextPage={activityQuery.hasNextPage}
              isFetchingNextPage={activityQuery.isFetchingNextPage}
              onShowAll={() => setShowAllActivities(true)}
              onLoadMore={() => void activityQuery.fetchNextPage()}
              onOpenPost={(postId) => navigate(`/post/${postId}`)}
              onRefresh={refreshProfile}
            />
          )}
          <div ref={sentinelRef} aria-hidden="true" />
        </>
      )}

      {listKind && (
        <FollowListDialog
          username={data.username}
          kind={listKind}
          onClose={() => setListKind(null)}
        />
      )}
    </>,
  );
};
