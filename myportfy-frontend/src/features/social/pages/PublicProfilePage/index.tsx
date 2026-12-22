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
      <Styled.Header aria-label={`Perfil de ${displayName}`}>
        <Styled.Avatar src={resolveAvatarUrl(data)} alt="" />
        <Styled.Identity>
          <h1>{displayName}</h1>
          <Styled.Username>@{data.username}</Styled.Username>
          {data.headline && <Styled.Headline>{data.headline}</Styled.Headline>}
          <Styled.Counters>
            <Styled.Counter
              type="button"
              onClick={() => setListKind('followers')}
              aria-label={`Ver seguidores de ${displayName}, ${data.followerCount}`}
            >
              <strong>{data.followerCount}</strong> seguidores
            </Styled.Counter>
            <Styled.Counter
              type="button"
              onClick={() => setListKind('following')}
              aria-label={`Ver quem ${displayName} segue, ${data.followingCount}`}
            >
              <strong>{data.followingCount}</strong> seguindo
            </Styled.Counter>
            <Styled.Counter
              type="button"
              onClick={() => setShowAllPosts(true)}
              aria-label={`Ver publicações de ${displayName}`}
            >
              <strong>{data.postCount}</strong> publicações
            </Styled.Counter>
          </Styled.Counters>
        </Styled.Identity>
        <Styled.Actions>
          {data.isMe ? (
            <>
              <Styled.GhostLink to="?aba=editar">
                Editar perfil
              </Styled.GhostLink>
              <Styled.GhostLink to="?aba=configuracoes">
                Configurações
              </Styled.GhostLink>
            </>
          ) : (
            data.postsVisible && (
              <FollowButton
                username={data.username}
                followedByMe={data.followedByMe}
                displayName={displayName}
              />
            )
          )}
          {data.isMe ? (
            <Styled.PortfolioLink to="/editor">
              Editar portfólio
            </Styled.PortfolioLink>
          ) : (
            <Styled.PortfolioLink
              to={`/${encodeURIComponent(data.portfolioSlug)}`}
            >
              Ver portfólio
            </Styled.PortfolioLink>
          )}
          {!data.isMe && (
            <AuthorMenu
              username={data.username}
              displayName={displayName}
              mutedByMe={data.mutedByMe}
              blockedByMe={data.blockedByMe}
              onChanged={refreshProfile}
            />
          )}
        </Styled.Actions>
      </Styled.Header>

      {data.isMe && (
        <Styled.Tabs role="tablist" aria-label="Seções do perfil">
          <Styled.TabButton
            type="button"
            role="tab"
            aria-selected={tab === 'publicacoes'}
            $active={tab === 'publicacoes'}
            onClick={() => setSearchParams({})}
          >
            Publicações
          </Styled.TabButton>
          <Styled.TabButton
            type="button"
            role="tab"
            aria-selected={tab === 'editar'}
            $active={tab === 'editar'}
            onClick={() => setSearchParams({ aba: 'editar' })}
          >
            Editar perfil
          </Styled.TabButton>
          <Styled.TabButton
            type="button"
            role="tab"
            aria-selected={tab === 'configuracoes'}
            $active={tab === 'configuracoes'}
            onClick={() => setSearchParams({ aba: 'configuracoes' })}
          >
            Configurações
          </Styled.TabButton>
        </Styled.Tabs>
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
          <Styled.SectionTitle>Posts</Styled.SectionTitle>
          <Styled.PostList aria-label={`Publicações de ${displayName}`}>
            {visiblePosts.length === 0 && !postsQuery.isLoading && (
              <Styled.Message>
                Nenhuma publicação por aqui ainda.
              </Styled.Message>
            )}
            {visiblePosts.map((post) => (
              <PostComponent
                key={post.id}
                props={post}
                toggleUpdated={refreshProfile}
              />
            ))}
            {!showAllPosts && data.hasMorePosts && (
              <Styled.LoadMore
                type="button"
                onClick={() => setShowAllPosts(true)}
              >
                Ver todos os posts
              </Styled.LoadMore>
            )}
            {showAllPosts && postsQuery.hasNextPage && (
              <Styled.LoadMore
                type="button"
                disabled={postsQuery.isFetchingNextPage}
                onClick={() => void postsQuery.fetchNextPage()}
              >
                {postsQuery.isFetchingNextPage
                  ? 'Carregando...'
                  : 'Carregar mais posts'}
              </Styled.LoadMore>
            )}
          </Styled.PostList>
          {showActivity && (
            <>
              <Styled.SectionTitle>Interações</Styled.SectionTitle>
              {activities.length === 0 && !activityQuery.isLoading && (
                <Styled.Message>
                  Nenhuma interação pública por aqui ainda.
                </Styled.Message>
              )}
              {activities.length > 0 && (
                <Styled.ActivityList
                  aria-label={`Interações de ${displayName}`}
                >
                  {activities.map((activity) => (
                    <Styled.ActivityItem key={activity.id}>
                      {activityIcon(activity.type)}
                      <span>
                        <ProfileLink username={data.username}>
                          {displayName}
                        </ProfileLink>{' '}
                        {activityText(activity)}
                        <small>{timeDifference(activity.createdAt)}</small>
                      </span>
                      {activity.post && (
                        <Styled.ActivityPost>
                          <PostComponent
                            props={activity.post}
                            toggleUpdated={refreshProfile}
                          />
                        </Styled.ActivityPost>
                      )}
                      {activity.comment && (
                        <TopCommentPreview
                          comment={activity.comment}
                          onOpenThread={() =>
                            activity.postId &&
                            navigate(`/post/${activity.postId}`)
                          }
                        />
                      )}
                    </Styled.ActivityItem>
                  ))}
                </Styled.ActivityList>
              )}
              {!showAllActivities && publicationActivities.length > 2 && (
                <Styled.PostList>
                  <Styled.LoadMore
                    type="button"
                    onClick={() => setShowAllActivities(true)}
                  >
                    Ver todas as interações
                  </Styled.LoadMore>
                </Styled.PostList>
              )}
              {showAllActivities && activityQuery.hasNextPage && (
                <Styled.PostList>
                  <Styled.LoadMore
                    type="button"
                    disabled={activityQuery.isFetchingNextPage}
                    onClick={() => void activityQuery.fetchNextPage()}
                  >
                    {activityQuery.isFetchingNextPage
                      ? 'Carregando...'
                      : 'Carregar mais interações'}
                  </Styled.LoadMore>
                </Styled.PostList>
              )}
            </>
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
