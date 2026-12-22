import { resolveAvatarUrl } from '../../../../shared/lib/avatar';
import { AuthorMenu } from '../../components/AuthorMenu';
import { FollowButton } from '../../components/FollowButton';
import type { UserProfile } from '../../types';
import * as Styled from './styles';

type ProfileHeaderProps = {
  data: UserProfile;
  displayName: string;
  onShowFollowers: () => void;
  onShowFollowing: () => void;
  onShowAllPosts: () => void;
  onChanged: () => void;
};

/** Cabeçalho do perfil: avatar, nome, contadores e ações. */
export const ProfileHeader = ({
  data,
  displayName,
  onShowFollowers,
  onShowFollowing,
  onShowAllPosts,
  onChanged,
}: ProfileHeaderProps) => (
  <Styled.Header aria-label={`Perfil de ${displayName}`}>
    <Styled.Avatar src={resolveAvatarUrl(data)} alt="" />
    <Styled.Identity>
      <h1>{displayName}</h1>
      <Styled.Username>@{data.username}</Styled.Username>
      {data.headline && <Styled.Headline>{data.headline}</Styled.Headline>}
      <Styled.Counters>
        <Styled.Counter
          type="button"
          onClick={onShowFollowers}
          aria-label={`Ver seguidores de ${displayName}, ${data.followerCount}`}
        >
          <strong>{data.followerCount}</strong> seguidores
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
    </Styled.Identity>
    <Styled.Actions>
      {data.isMe ? (
        <>
          <Styled.GhostLink to="?aba=editar">Editar perfil</Styled.GhostLink>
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
        <Styled.PortfolioLink to={`/${encodeURIComponent(data.portfolioSlug)}`}>
          Ver portfólio
        </Styled.PortfolioLink>
      )}
      {!data.isMe && (
        <AuthorMenu
          username={data.username}
          displayName={displayName}
          mutedByMe={data.mutedByMe}
          blockedByMe={data.blockedByMe}
          onChanged={onChanged}
        />
      )}
    </Styled.Actions>
  </Styled.Header>
);
