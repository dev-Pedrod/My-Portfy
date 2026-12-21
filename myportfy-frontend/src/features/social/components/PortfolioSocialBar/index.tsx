import { useEffect, useState } from "react";

import type { FollowListKind } from "../../types";
import { AuthorMenu } from "../AuthorMenu";
import { FollowButton } from "../FollowButton";
import { FollowListDialog } from "../FollowListDialog";
import * as Styled from "./styles";

type PortfolioSocialBarProps = {
  username: string;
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
 * seguidores acompanha o toggle na hora (delta local reconciliado
 * pelo refetch do portfólio).
 */
export const PortfolioSocialBar = ({
  username,
  displayName,
  followerCount,
  followingCount,
  followedByMe,
  mutedByMe,
  blockedByMe,
  isOwner,
}: PortfolioSocialBarProps) => {
  const [listKind, setListKind] = useState<FollowListKind | null>(null);
  const [delta, setDelta] = useState(0);

  useEffect(() => {
    setDelta(0);
  }, [username, followerCount]);

  const followers = (followerCount ?? 0) + delta;
  const following = followingCount ?? 0;

  return (
    <>
      <Styled.Bar aria-label={`Seguidores de @${username}`}>
        <Styled.Counter
          type="button"
          aria-label={`Ver seguidores, ${followers}`}
          onClick={() => setListKind("followers")}
        >
          <strong>{followers}</strong>
          {followers === 1 ? "seguidor" : "seguidores"}
        </Styled.Counter>
        <Styled.Counter
          type="button"
          aria-label={`Ver quem @${username} segue, ${following}`}
          onClick={() => setListKind("following")}
        >
          <strong>{following}</strong>
          seguindo
        </Styled.Counter>
        {!isOwner && !blockedByMe && (
          <FollowButton
            username={username}
            followedByMe={Boolean(followedByMe)}
            displayName={displayName ?? undefined}
            onToggled={(followed) =>
              setDelta((value) => value + (followed ? 1 : -1))
            }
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
