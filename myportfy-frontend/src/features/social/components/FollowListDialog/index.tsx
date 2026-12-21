import { useEffect, useMemo, useRef } from "react";
import { FaTimes } from "react-icons/fa";

import { resolveAvatarUrl } from "../../../../shared/lib/avatar";
import { ProfileLink } from "../../../../shared/ui/ProfileLink";
import { useFollowList } from "../../hooks/useFollow";
import type { FollowListKind } from "../../types";
import { FollowButton } from "../FollowButton";
import * as Styled from "./styles";

type FollowListDialogProps = {
  username: string;
  kind: FollowListKind;
  onClose: () => void;
};

/**
 * Lista de seguidores/seguindo em diálogo, paginada por cursor com
 * scroll (sentinela) e botão "Carregar mais" como alternativa.
 */
export const FollowListDialog = ({
  username,
  kind,
  onClose,
}: FollowListDialogProps) => {
  const title = kind === "followers" ? "Seguidores" : "Seguindo";
  const list = useFollowList(username, kind, true);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const items = useMemo(() => {
    const seen = new Set<number>();
    return (list.data?.pages ?? []).flatMap((page) =>
      page.items.filter((item) => !seen.has(item.id) && seen.add(item.id)),
    );
  }, [list.data]);

  const { hasNextPage, isFetchingNextPage, fetchNextPage } = list;
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (
          entries.some((entry) => entry.isIntersecting) &&
          hasNextPage &&
          !isFetchingNextPage
        ) {
          void fetchNextPage();
        }
      },
      { root: listRef.current, rootMargin: "160px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, items.length]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <Styled.Overlay onClick={onClose}>
      <Styled.Dialog
        role="dialog"
        aria-modal="true"
        aria-label={`${title} de @${username}`}
        onClick={(event) => event.stopPropagation()}
      >
        <Styled.Header>
          <h2>{title}</h2>
          <Styled.CloseButton
            type="button"
            aria-label={`Fechar ${title.toLowerCase()}`}
            onClick={onClose}
          >
            <FaTimes aria-hidden="true" />
          </Styled.CloseButton>
        </Styled.Header>

        {list.isPending ? (
          <Styled.Message>Carregando...</Styled.Message>
        ) : list.isError ? (
          <Styled.Message role="alert">
            Não foi possível carregar a lista. Tente novamente.
          </Styled.Message>
        ) : items.length === 0 ? (
          <Styled.Message>
            {kind === "followers"
              ? "Ninguém segue este perfil ainda."
              : "Este perfil ainda não segue ninguém."}
          </Styled.Message>
        ) : (
          <>
            <Styled.List ref={listRef}>
              {items.map((person) => (
                <Styled.Item key={person.id}>
                  <ProfileLink
                    username={person.username}
                    ariaLabel={`Ver perfil de ${person.fullName || person.username}`}
                  >
                    <img src={resolveAvatarUrl(person)} alt="" />
                  </ProfileLink>
                  <span className="who">
                    <span className="name">
                      <ProfileLink username={person.username}>
                        {person.fullName || person.username}
                      </ProfileLink>
                    </span>
                    <span className="username">
                      <ProfileLink username={person.username}>
                        @{person.username}
                      </ProfileLink>
                    </span>
                  </span>
                  <FollowButton
                    username={person.username}
                    followedByMe={person.followedByMe}
                    displayName={person.fullName ?? undefined}
                    compact
                  />
                </Styled.Item>
              ))}
              <div ref={sentinelRef} aria-hidden="true" />
            </Styled.List>
            {hasNextPage && (
              <Styled.MoreButton
                type="button"
                disabled={isFetchingNextPage}
                onClick={() => void fetchNextPage()}
              >
                {isFetchingNextPage ? "Carregando..." : "Carregar mais"}
              </Styled.MoreButton>
            )}
          </>
        )}
      </Styled.Dialog>
    </Styled.Overlay>
  );
};
