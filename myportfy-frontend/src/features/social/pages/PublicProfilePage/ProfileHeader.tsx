import { useAvatarResolver } from '../../../../shared/ui/useAvatarResolver';
import { AuthorMenu } from '../../components/AuthorMenu';
import { FollowButton } from '../../components/FollowButton';
import { useQueuedFollow } from '../../follows/useQueuedFollow';
import type { UserProfile } from '../../types';
import { ProfileBio } from './ProfileBio';
import * as Styled from './styles';

type ProfileHeaderProps = {
  data: UserProfile;
  displayName: string;
  onShowFollowers: () => void;
  onShowFollowing: () => void;
  onShowAllPosts: () => void;
  onChanged: () => void;
};

/**
 * Cabeçalho do perfil (#1045): foto com os contadores ao lado e
 * nome, @ e bio embaixo, em largura cheia. No próprio perfil não
 * há linha de ações — Editar perfil e Configurações são as abas
 * logo abaixo e o Editar portfólio mora no cartão de perfil do
 * feed; no de terceiros ficam Seguir, Ver portfólio e o menu.
 */
export const ProfileHeader = ({
  data,
  displayName,
  onShowFollowers,
  onShowFollowing,
  onShowAllPosts,
  onChanged,
}: ProfileHeaderProps) => {
  // O contador de seguidores acompanha o gesto na hora pelo
  // overlay da fila de seguir (#792), antes do flush confirmar.
  const avatarUrl = useAvatarResolver();
  const { followerCount } = useQueuedFollow(data.publicId, data.username, {
    following: data.followedByMe,
    followerCount: data.followerCount,
  });
  const followers = followerCount ?? data.followerCount;
  return (
    <Styled.Header aria-label={`Perfil de ${displayName}`}>
      <Styled.TopRow>
        <Styled.Avatar src={avatarUrl(data)} alt="" />
        <Styled.Counters>
          <Styled.Counter
            type="button"
            onClick={onShowFollowers}
            aria-label={`Ver seguidores de ${displayName}, ${followers}`}
          >
            <strong>{followers}</strong> seguidores
          </Styled.Counter>
          <Styled.Counter
            type="button"
            onClick={onShowFollowing}
            aria-label={`Ver quem ${displayName} segue, ${data.followingCount}`}
          >
            <strong>{data.followingCount}</strong> seguindo
          </Styled.Counter>
          <Styled.Counter
            type="button"
            onClick={onShowAllPosts}
            aria-label={`Ver publicações de ${displayName}`}
          >
            <strong>{data.postCount}</strong> publicações
          </Styled.Counter>
        </Styled.Counters>
        {!data.isMe && (
          <Styled.Actions>
            {data.postsVisible && (
              <FollowButton
                username={data.username}
                userPublicId={data.publicId}
                followedByMe={data.followedByMe}
                displayName={displayName}
              />
            )}
            <Styled.PortfolioLink
              to={`/p/${encodeURIComponent(data.portfolioSlug)}`}
            >
              Ver portfólio
            </Styled.PortfolioLink>
            <AuthorMenu
              username={data.username}
              displayName={displayName}
              mutedByMe={data.mutedByMe}
              blockedByMe={data.blockedByMe}
              onChanged={onChanged}
            />
          </Styled.Actions>
        )}
      </Styled.TopRow>
      <Styled.Identity>
        <h1>{displayName}</h1>
        <Styled.Username>@{data.username}</Styled.Username>
        {data.headline && <ProfileBio text={data.headline} />}
      </Styled.Identity>
    </Styled.Header>
  );
};
