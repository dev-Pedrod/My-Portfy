import { useState } from 'react';

import type { FollowListKind } from '../../types';
import { useQueuedFollow } from '../../follows/useQueuedFollow';
import { AuthorMenu } from '../AuthorMenu';
import { FollowButton } from '../FollowButton';
import { FollowListDialog } from '../FollowListDialog';
import * as Styled from './styles';

type PortfolioSocialBarProps = {
  username: string;
  /** publicId do dono do portfólio: chave do lote de seguir (#792). */
  userPublicId?: string;
  displayName?: string | null;
  followerCount?: number | null;
  followingCount?: number | null;
  followedByMe?: boolean | null;
  mutedByMe?: boolean | null;
  blockedByMe?: boolean | null;
  isOwner: boolean;
};

/**
 * Contadores de seguidores/seguindo do portfólio público com listas
 * em diálogo e botão Seguir para quem visita. O contador de
 * seguidores acompanha o gesto na hora pelo overlay da fila de
 * seguir (#792) e reconcilia com o resumo do lote aplicado.
 */
export const PortfolioSocialBar = ({
  username,
  userPublicId,
  displayName,
  followerCount,
  followingCount,
  followedByMe,
  mutedByMe,
  blockedByMe,
  isOwner,
}: PortfolioSocialBarProps) => {
  const [listKind, setListKind] = useState<FollowListKind | null>(null);
  const { followerCount: followersOverlay } = useQueuedFollow(
    userPublicId ?? null,
    username,
    {
      following: Boolean(followedByMe),
      followerCount: followerCount ?? null,
    },
  );

  const followers = followersOverlay ?? followerCount ?? 0;
  const following = followingCount ?? 0;

  return (
    <>
      <Styled.Bar aria-label={`Seguidores de @${username}`}>
        <Styled.Counter
          type="button"
          aria-label={`Ver seguidores, ${followers}`}
          onClick={() => setListKind('followers')}
        >
          <strong>{followers}</strong>
          {followers === 1 ? 'seguidor' : 'seguidores'}
        </Styled.Counter>
        <Styled.Counter
          type="button"
          aria-label={`Ver quem @${username} segue, ${following}`}
          onClick={() => setListKind('following')}
        >
          <strong>{following}</strong>
          seguindo
        </Styled.Counter>
        {!isOwner && !blockedByMe && (
          <FollowButton
            username={username}
            userPublicId={userPublicId}
            followedByMe={Boolean(followedByMe)}
            displayName={displayName ?? undefined}
          />
        )}
        {!isOwner && (
          <AuthorMenu
            username={username}
            displayName={displayName}
            mutedByMe={mutedByMe}
            blockedByMe={blockedByMe}
          />
        )}
      </Styled.Bar>
      {listKind && (
        <FollowListDialog
          username={username}
          kind={listKind}
          onClose={() => setListKind(null)}
        />
      )}
    </>
  );
};
