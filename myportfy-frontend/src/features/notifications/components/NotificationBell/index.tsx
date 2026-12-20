import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaBell } from "react-icons/fa";

import { useToast } from "../../../../shared/ui/toast";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationList,
  useUnreadCount,
} from "../../hooks/useNotifications";
import type { AppNotification } from "../../types";
import { getApiErrorMessage } from "../../../../shared/api/api-error";
import { resolveAvatarUrl } from "../../../../shared/lib/avatar";
import { ProfileLink } from "../../../../shared/ui/ProfileLink";
import { timeDifference } from "../../../../shared/lib/time-difference";
import * as Styled from "./styles";

function notificationSuffix(notification: AppNotification) {
  const post = notification.postTitle ? ` "${notification.postTitle}"` : "";
  switch (notification.type) {
    case "POST_REACTION":
      return notification.actorCount > 1
        ? ` e mais ${notification.actorCount - 1} reagiram à sua publicação${post}.`
        : ` reagiu à sua publicação${post}.`;
    case "MENTION":
      return ` mencionou você${post ? ` em${post}` : " numa publicação"}.`;
    case "COMMENT_REPLY":
      return ` respondeu seu comentário${post ? ` em${post}` : ""}.`;
    default:
      return ` comentou na sua publicação${post}.`;
  }
}

/** Sino com badge; polling leve do contador, pausado com a aba oculta. */
export const NotificationBell = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { data: unread = 0 } = useUnreadCount();
  const list = useNotificationList(open);
  const items = list.data?.items ?? [];
  const loading = open && list.isPending;
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  useEffect(() => {
    if (open && list.isError) {
      showToast(
        getApiErrorMessage(list.error, "Não foi possível carregar as notificações."),
        false,
      );
    }
  }, [open, list.isError, list.error, showToast]);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (
        event.target instanceof Node &&
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mouseup", close);
    return () => document.removeEventListener("mouseup", close);
  }, [open]);

  const toggle = () => setOpen((value) => !value);

  const openNotification = async (notification: AppNotification) => {
    if (!notification.read) {
      // Otimista no cache; navegar mesmo se marcar como lida falhar.
      markRead.mutate(notification.id);
    }
    setOpen(false);
    navigate(`/post/${notification.postId}${notification.commentId ? `?comment=${notification.commentId}` : ""}`);
  };

  const readAll = async () => {
    try {
      await markAllRead.mutateAsync();
    } catch (error) {
      showToast(getApiErrorMessage(error, "Não foi possível marcar como lidas."), false);
    }
  };

  return (
    <Styled.Wrapper ref={wrapperRef}>
      <Styled.BellButton
        type="button"
        aria-label={unread > 0 ? `Notificações, ${unread} não lidas` : "Notificações"}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
      >
        <FaBell aria-hidden="true" />
        {unread > 0 && <Styled.Badge>{unread > 99 ? "99+" : unread}</Styled.Badge>}
      </Styled.BellButton>
      {open && (
        <Styled.Dropdown role="menu" aria-label="Notificações">
          <Styled.Header>
            <Styled.Title>Notificações</Styled.Title>
            {unread > 0 && (
              <Styled.Ghost type="button" onClick={() => void readAll()}>
                Marcar todas como lidas
              </Styled.Ghost>
            )}
          </Styled.Header>
          {loading && <Styled.Message>Carregando...</Styled.Message>}
          {!loading && items.length === 0 && (
            <Styled.Message>Nenhuma notificação por aqui.</Styled.Message>
          )}
          {items.map((notification) => (
            <Styled.Item key={notification.id} $read={notification.read} onClick={() => void openNotification(notification)}>
              <ProfileLink
                username={notification.actor?.username}
                ariaLabel={notification.actor ? `Ver perfil de ${notification.actor.fullName}` : undefined}
                onNavigate={() => setOpen(false)}
              >
                <img src={resolveAvatarUrl(notification.actor)} alt="" />
              </ProfileLink>
              <Styled.ItemText>
                <ProfileLink
                  username={notification.actor?.username}
                  onNavigate={() => setOpen(false)}
                >
                  {notification.actor?.fullName ?? "Alguém"}
                </ProfileLink>
                <Styled.ItemAction
                  type="button"
                  onClick={() => void openNotification(notification)}
                >
                  {notificationSuffix(notification)}
                  <small>{timeDifference(notification.createdAt)}</small>
                </Styled.ItemAction>
              </Styled.ItemText>
            </Styled.Item>
          ))}
        </Styled.Dropdown>
      )}
    </Styled.Wrapper>
  );
};
