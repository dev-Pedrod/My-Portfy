import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { FaBolt, FaCommentAlt, FaUserPlus } from "react-icons/fa";

import { resolveAvatarUrl } from "../../../../shared/lib/avatar";
import { timeDifference } from "../../../../shared/lib/time-difference";
import { queryKeys } from "../../../../shared/api/query-keys";
import { Post as PostComponent } from "../../../feed/components/PostComponent";
import { AuthorMenu } from "../../components/AuthorMenu";
import { FollowButton } from "../../components/FollowButton";
import { FollowListDialog } from "../../components/FollowListDialog";
import {
  useProfileActivity,
  useProfilePosts,
  usePublicProfile,
} from "../../hooks/usePublicProfile";
import type { FollowListKind, UserActivity } from "../../types";
import * as Styled from "./styles";

type Tab = "posts" | "activity";

function activityText(activity: UserActivity) {
  if (activity.type === "FOLLOW") {
    return (
      <>
        Começou a seguir{" "}
        {activity.targetUsername ? (
          <Link to={`/u/${encodeURIComponent(activity.targetUsername)}`}>
            {activity.targetFullName ?? `@${activity.targetUsername}`}
          </Link>
        ) : (
          "alguém"
        )}
      </>
    );
  }
  const verb = activity.type === "REACTION" ? "Reagiu a" : "Comentou em";
  return (
    <>
      {verb}{" "}
      {activity.postId ? (
        <Link to={`/post/${activity.postId}`}>
          {activity.postTitle?.trim() || "uma publicação"}
        </Link>
      ) : (
        "uma publicação"
      )}
    </>
  );
}

const activityIcon = (type: UserActivity["type"]) => {
  if (type === "FOLLOW") return <FaUserPlus aria-hidden="true" />;
  if (type === "COMMENT") return <FaCommentAlt aria-hidden="true" />;
  return <FaBolt aria-hidden="true" />;
};

/**
 * Perfil público social em /u/:username: cabeçalho com contadores,
 * Seguir e Ver portfólio, abas Posts (5 recentes + Ver todos) e
 * Interações. O portfólio continua em /:username.
 */
export const PublicProfilePage = () => {
  const { username = "" } = useParams();
  const queryClient = useQueryClient();
  const profile = usePublicProfile(username);
  const [tab, setTab] = useState<Tab>("posts");
  const [showAllPosts, setShowAllPosts] = useState(false);
  const [listKind, setListKind] = useState<FollowListKind | null>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const data = profile.data;
  const showActivityTab = Boolean(
    data && data.postsVisible && (data.showInteractions || data.isMe),
  );
  const postsQuery = useProfilePosts(
    username,
    showAllPosts && Boolean(data?.postsVisible),
  );
  const activityQuery = useProfileActivity(
    username,
    tab === "activity" && showActivityTab,
  );

  useEffect(() => {
    setTab("posts");
    setShowAllPosts(false);
  }, [username]);

  useEffect(() => {
    if (data) {
      document.title = `${data.fullName ?? `@${data.username}`} (@${data.username}) | MyPortfy`;
    }
  }, [data]);

  const activeQuery = tab === "posts" ? postsQuery : activityQuery;
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = activeQuery;
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasNextPage) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting) && !isFetchingNextPage) {
          void fetchNextPage();
        }
      },
      { rootMargin: "320px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, tab, showAllPosts]);

  if (profile.isLoading) {
    return (
      <Styled.Page>
        <Styled.Message>Carregando perfil...</Styled.Message>
      </Styled.Page>
    );
  }
  if (profile.isError || !data) {
    return (
      <Styled.Page>
        <Styled.Message>
          Não existe um perfil público para “{username}”. Confira o nome de
          usuário.
        </Styled.Message>
      </Styled.Page>
    );
  }

  const displayName = data.fullName ?? `@${data.username}`;
  const allPosts = postsQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const visiblePosts = showAllPosts ? allPosts : data.recentPosts;
  const activities =
    activityQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const refreshProfile = () => {
    void queryClient.invalidateQueries({
      queryKey: queryKeys.publicProfile(username),
    });
  };

  return (
    <Styled.Page>
      <Styled.Header aria-label={`Perfil de ${displayName}`}>
        <Styled.Avatar src={resolveAvatarUrl(data)} alt="" />
        <Styled.Identity>
          <h1>{displayName}</h1>
          <Styled.Username>@{data.username}</Styled.Username>
          {data.headline && <Styled.Headline>{data.headline}</Styled.Headline>}
          <Styled.Counters>
            <Styled.Counter
              type="button"
              onClick={() => setListKind("followers")}
              aria-label={`Ver seguidores de ${displayName}`}
            >
              <strong>{data.followerCount}</strong> seguidores
            </Styled.Counter>
            <Styled.Counter
              type="button"
              onClick={() => setListKind("following")}
              aria-label={`Ver quem ${displayName} segue`}
            >
              <strong>{data.followingCount}</strong> seguindo
            </Styled.Counter>
            <Styled.Counter
              type="button"
              onClick={() => setTab("posts")}
              aria-label={`Ver publicações de ${displayName}`}
            >
              <strong>{data.postCount}</strong> publicações
            </Styled.Counter>
          </Styled.Counters>
        </Styled.Identity>
        <Styled.Actions>
          {data.isMe ? (
            <>
              <Styled.GhostLink to="/profile">Editar perfil</Styled.GhostLink>
              <Styled.GhostLink to="/settings">Configurações</Styled.GhostLink>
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
          <Styled.PortfolioLink to={`/${encodeURIComponent(data.portfolioSlug)}`}>
            Ver portfólio
          </Styled.PortfolioLink>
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

      {!data.postsVisible ? (
        <Styled.Message>
          As publicações e interações deste perfil não estão visíveis para
          você. O portfólio público continua acessível pelo botão acima.
        </Styled.Message>
      ) : (
        <>
          <Styled.Tabs role="tablist" aria-label="Conteúdo do perfil">
            <Styled.Tab
              type="button"
              role="tab"
              aria-selected={tab === "posts"}
              $active={tab === "posts"}
              onClick={() => setTab("posts")}
            >
              Posts
            </Styled.Tab>
            {showActivityTab && (
              <Styled.Tab
                type="button"
                role="tab"
                aria-selected={tab === "activity"}
                $active={tab === "activity"}
                onClick={() => setTab("activity")}
              >
                Interações
              </Styled.Tab>
            )}
          </Styled.Tabs>

          {tab === "posts" ? (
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
                    ? "Carregando..."
                    : "Carregar mais posts"}
                </Styled.LoadMore>
              )}
            </Styled.PostList>
          ) : (
            <>
              {activities.length === 0 && !activityQuery.isLoading && (
                <Styled.Message>
                  Nenhuma interação pública por aqui ainda.
                </Styled.Message>
              )}
              {activities.length > 0 && (
                <Styled.ActivityList aria-label={`Interações de ${displayName}`}>
                  {activities.map((activity) => (
                    <Styled.ActivityItem key={activity.id}>
                      {activityIcon(activity.type)}
                      <span>
                        {activityText(activity)}
                        <small>{timeDifference(activity.createdAt)}</small>
                      </span>
                    </Styled.ActivityItem>
                  ))}
                </Styled.ActivityList>
              )}
              {activityQuery.hasNextPage && (
                <Styled.PostList>
                  <Styled.LoadMore
                    type="button"
                    disabled={activityQuery.isFetchingNextPage}
                    onClick={() => void activityQuery.fetchNextPage()}
                  >
                    {activityQuery.isFetchingNextPage
                      ? "Carregando..."
                      : "Carregar mais interações"}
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
    </Styled.Page>
  );
};
