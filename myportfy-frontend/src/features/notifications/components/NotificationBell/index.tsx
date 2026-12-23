import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '../../../../shared/api/query-keys';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FiBell } from 'react-icons/fi';

import { useToast } from '../../../../shared/ui/toast';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationList,
  useUnreadCount,
} from '../../hooks/useNotifications';
import type { AppNotification } from '../../types';
import { getApiErrorMessage } from '../../../../shared/api/api-error';
import { resolveAvatarUrl } from '../../../../shared/lib/avatar';
import { ProfileLink } from '../../../../shared/ui/ProfileLink';
import { timeDifference } from '../../../../shared/lib/time-difference';
import * as Styled from './styles';

function notificationSuffix(notification: AppNotification) {
  const post = notification.postTitle ? ` "${notification.postTitle}"` : '';
  switch (notification.type) {
    case 'POST_REACTION':
      return notification.actorCount > 1
        ? ` e mais ${notification.actorCount - 1} reagiram à sua publicação${post}.`
        : ` reagiu à sua publicação${post}.`;
    case 'FOLLOW':
      return notification.actorCount > 1
        ? ` e mais ${notification.actorCount - 1} começaram a seguir você.`
        : ' começou a seguir você.';
    case 'MENTION':
      return ` mencionou você${post ? ` em${post}` : ' numa publicação'}.`;
    case 'MODERATION':
      return post
        ? `: aviso de moderação sobre sua publicação${post}. Toque para ver e contestar.`
        : ': aviso de moderação sobre seu conteúdo. Toque para ver e contestar.';
    case 'COMMENT_REPLY':
      return ` respondeu seu comentário${post ? ` em${post}` : ''}.`;
    default:
      return ` comentou na sua publicação${post}.`;
  }
}

/** Sino com badge; polling leve do contador, pausado com a aba oculta. */
export const NotificationBell = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();
  // Deep link do e-mail de notificações: /feed?notifications=1 abre o sino.
  const [open, setOpen] = useState(searchParams.get('notifications') === '1');
  const wrapperRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLButtonElement>(null);
  const queryClient = useQueryClient();
  const { data: unread = 0 } = useUnreadCount();
  const list = useNotificationList(open);
  // Páginas anexadas pelo scroll, sem duplicar id (retry/resposta repetida).
  const items = useMemo(() => {
    const seen = new Set<number>();
    return (list.data?.pages ?? []).flatMap((page) =>
      page.items.filter((item) => !seen.has(item.id) && seen.add(item.id)),
    );
  }, [list.data]);
  const loading = open && list.isPending;
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  // Fechar descarta as páginas carregadas: reabrir volta às 5 mais recentes.
  const close = useCallback(() => {
    setOpen(false);
    queryClient.removeQueries({ queryKey: queryKeys.notifications });
  }, [queryClient]);

  useEffect(() => {
    if (!open) return;
    const onMouseUp = (event: MouseEvent) => {
      if (
        event.target instanceof Node &&
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target)
      ) {
        close();
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close();
        bellRef.current?.focus();
      }
    };
    document.addEventListener('mouseup', onMouseUp);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mouseup', onMouseUp);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, close]);

  const { hasNextPage, isFetchingNextPage, fetchNextPage } = list;
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!open || !sentinel || !hasNextPage) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (
          entries.some((entry) => entry.isIntersecting) &&
          !isFetchingNextPage
        ) {
          void fetchNextPage();
        }
      },
      { root: dropdownRef.current, rootMargin: '192px' },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [open, hasNextPage, isFetchingNextPage, fetchNextPage, items.length]);

  const toggle = () => (open ? close() : setOpen(true));

  const openNotification = async (notification: AppNotification) => {
    if (!notification.read) {
      // Otimista no cache; navegar mesmo se marcar como lida falhar.
      markRead.mutate(notification.id);
    }
    close();
    if (notification.type === 'MODERATION' && !notification.postId) {
      navigate(
        notification.actor?.username
          ? `/u/${notification.actor.username}`
          : '/feed',
      );
      return;
    }
    if (notification.type === 'FOLLOW' && notification.actor?.username) {
      navigate(`/u/${notification.actor.username}`);
      return;
    }
    navigate(
      `/post/${notification.postPublicId ?? notification.postId}${notification.commentPublicId ? `?comment=${notification.commentPublicId}` : notification.commentId ? `?comment=${notification.commentId}` : ''}`,
    );
  };

  const readAll = async () => {
    try {
      await markAllRead.mutateAsync();
    } catch (error) {
      showToast(
        getApiErrorMessage(error, 'Não foi possível marcar como lidas.'),
        false,
      );
    }
  };

  return (
    <Styled.Wrapper ref={wrapperRef}>
      <Styled.BellButton
        ref={bellRef}
        type="button"
        aria-label={
          unread > 0 ? `Notificações, ${unread} não lidas` : 'Notificações'
        }
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
      >
        <FiBell aria-hidden="true" />
        {unread > 0 && (
          <Styled.Badge>{unread > 99 ? '99+' : unread}</Styled.Badge>
        )}
      </Styled.BellButton>
      {open && (
        <Styled.Dropdown
          ref={dropdownRef}
          role="menu"
          aria-label="Notificações"
        >
          <Styled.Header>
            <Styled.Title>Notificações</Styled.Title>
            {unread > 0 && (
              <Styled.Ghost type="button" onClick={() => void readAll()}>
                Marcar todas como lidas
              </Styled.Ghost>
            )}
          </Styled.Header>
          {loading && <Styled.Message>Carregando...</Styled.Message>}
          {!loading && !list.isError && items.length === 0 && (
            <Styled.Message>Nenhuma notificação por aqui.</Styled.Message>
          )}
          {items.map((notification) => (
            <Styled.Item
              key={notification.id}
              $read={notification.read}
              onClick={() => void openNotification(notification)}
            >
              <ProfileLink
                username={notification.actor?.username}
                ariaLabel={
                  notification.actor
                    ? `Ver perfil de ${notification.actor.fullName}`
                    : undefined
                }
                onNavigate={close}
              >
                <img src={resolveAvatarUrl(notification.actor)} alt="" />
              </ProfileLink>
              <Styled.ItemText>
                <ProfileLink
                  username={notification.actor?.username}
                  onNavigate={close}
                >
                  {notification.actor?.fullName ?? 'Alguém'}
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
          {!loading && list.isError && items.length === 0 && (
            <Styled.Message>
              {getApiErrorMessage(
                list.error,
                'Não foi possível carregar as notificações.',
              )}{' '}
              <Styled.Ghost type="button" onClick={() => void list.refetch()}>
                Tentar novamente
              </Styled.Ghost>
            </Styled.Message>
          )}
          {items.length > 0 && (
            <div ref={sentinelRef} aria-live="polite">
              {list.isFetchingNextPage && (
                <Styled.Message>Carregando mais...</Styled.Message>
              )}
              {list.isFetchNextPageError && (
                <Styled.Message>
                  Não foi possível carregar mais.{' '}
                  <Styled.Ghost
                    type="button"
                    onClick={() => void list.fetchNextPage()}
                  >
                    Tentar novamente
                  </Styled.Ghost>
                </Styled.Message>
              )}
              {!list.hasNextPage && !list.isFetchingNextPage && (
                <Styled.Message>Você viu todas as notificações.</Styled.Message>
              )}
            </div>
          )}
        </Styled.Dropdown>
      )}
    </Styled.Wrapper>
  );
};
