import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaBell } from "react-icons/fa";

import { useToast } from "../../shared/ui/toast";
import {
  getNotifications,
  getUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "../../service/interaction.service";
import type { AppNotification } from "../../types/interaction";
import { getApiErrorMessage } from "../../shared/api/api-error";
import { resolveAvatarUrl } from "../../shared/lib/avatar";
import { timeDifference } from "../../shared/lib/time-difference";
import * as Styled from "./styles";

const POLL_MS = 45_000;

function notificationText(notification: AppNotification) {
  const name = notification.actor?.fullName ?? "Alguém";
  const post = notification.postTitle ? ` "${notification.postTitle}"` : "";
  switch (notification.type) {
    case "POST_REACTION":
      return notification.actorCount > 1
        ? `${name} e mais ${notification.actorCount - 1} reagiram à sua publicação${post}.`
        : `${name} reagiu à sua publicação${post}.`;
    case "COMMENT_REPLY":
      return `${name} respondeu seu comentário${post ? ` em${post}` : ""}.`;
    default:
      return `${name} comentou na sua publicação${post}.`;
  }
}

/** Sino com badge; polling leve do contador, pausado com a aba oculta. */
export const NotificationBell = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const refreshCount = useCallback(async () => {
    try {
      setUnread(await getUnreadCount());
    } catch {
      // Polling silencioso: erro de rede não vira toast a cada ciclo.
    }
  }, []);

  useEffect(() => {
    void refreshCount();
    const timer = window.setInterval(() => {
      if (!document.hidden) void refreshCount();
    }, POLL_MS);
    const onFocus = () => void refreshCount();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [refreshCount]);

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

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (!next) return;
    setLoading(true);
    try {
      const page = await getNotifications();
      setItems(page.items);
    } catch (error) {
      showToast(getApiErrorMessage(error, "Não foi possível carregar as notificações."), false);
    } finally {
      setLoading(false);
    }
  };

  const openNotification = async (notification: AppNotification) => {
    try {
      if (!notification.read) {
        await markNotificationRead(notification.id);
        setUnread((value) => Math.max(0, value - 1));
        setItems((current) =>
          current.map((item) =>
            item.id === notification.id ? { ...item, read: true } : item,
          ),
        );
      }
    } catch {
      // Navegar mesmo se marcar como lida falhar.
    }
    setOpen(false);
    navigate(`/feed#post-${notification.postId}`);
  };

  const readAll = async () => {
    try {
      await markAllNotificationsRead();
      setUnread(0);
      setItems((current) => current.map((item) => ({ ...item, read: true })));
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
        onClick={() => void toggle()}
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
            <Styled.Item
              key={notification.id}
              type="button"
              $read={notification.read}
              onClick={() => void openNotification(notification)}
            >
              <img src={resolveAvatarUrl(notification.actor)} alt="" />
              <Styled.ItemText>
                {notificationText(notification)}
                <small>{timeDifference(notification.createdAt)}</small>
              </Styled.ItemText>
            </Styled.Item>
          ))}
        </Styled.Dropdown>
      )}
    </Styled.Wrapper>
  );
};
