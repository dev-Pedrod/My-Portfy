import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '../../../../shared/api/query-keys';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FiBell } from 'react-icons/fi';

import { useToast } from '../../../../shared/ui/toast';
import { useMobileViewport } from '../../../../shared/ui/useMobileViewport';
import { useNotificationSheet } from './useNotificationSheet';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationList,
  useUnreadCount,
} from '../../hooks/useNotifications';
import type { AppNotification } from '../../types';
import { getApiErrorMessage } from '../../../../shared/api/api-error';
import { useAvatarResolver } from '../../../../shared/ui/useAvatarResolver';
import { ProfileLink } from '../../../../shared/ui/ProfileLink';
import { NotificationSkeleton } from '../../../../shared/ui/Skeleton';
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

type NotificationBellProps = {
  /** Na navbar do topo o sino vira item de menu, com o rótulo
   * "Notificações" embaixo do ícone (#558). Na barra inferior o
   * rótulo é do item da barra, então o sino vai sem rótulo. */
  withLabel?: boolean;
};

/** Sino com badge; polling leve do contador, pausado com a aba oculta. */
export const NotificationBell = ({
  withLabel = false,
}: NotificationBellProps) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();
  // Deep link do e-mail de notificações: /feed?notifications=1 abre o sino.
  const [open, setOpen] = useState(searchParams.get('notifications') === '1');
  const wrapperRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const isMobile = useMobileViewport();
  const { useSheet, tipLeft, resetSheet } = useNotificationSheet({
    bellRef,
    sheetRef,
    open,
    isMobile,
  });
  const queryClient = useQueryClient();
  const { data: unread = 0 } = useUnreadCount();
  const avatarUrl = useAvatarResolver();
  const list = useNotificationList(open);
  // Páginas anexadas pelo scroll, sem duplicar publicId (retry/resposta repetida).
  const items = useMemo(() => {
    const seen = new Set<string>();
    return (list.data?.pages ?? []).flatMap((page) =>
      page.items.filter(
        (item) => !seen.has(item.publicId) && seen.add(item.publicId),
      ),
    );
  }, [list.data]);
  const loading = open && list.isPending;
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  // Fechar descarta as páginas carregadas: reabrir volta às 5 mais recentes.
  const close = useCallback(() => {
    setOpen(false);
    resetSheet();
    queryClient.removeQueries({ queryKey: queryKeys.notifications });
  }, [queryClient, resetSheet]);

  useEffect(() => {
    if (!open) return;
    const onMouseUp = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (wrapperRef.current?.contains(target)) return;
      // Com o portal, o painel sai do wrapper: ele conta como dentro.
      if (dropdownRef.current?.contains(target)) return;
      if (sheetRef.current?.contains(target)) return;
      // O item Notificações da barra inferior alterna pelo clique no
      // sino: se o clique-fora fechasse aqui, o clique programático
      // no sino reabriria o painel em seguida (#608).
      if (
        target instanceof Element &&
        target.closest('[data-notification-item]')
      ) {
        return;
      }
      close();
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

  // A ação da frase é um span com role="button" (#1155): a
  // ativação por teclado do botão nativo é reproduzida à mão —
  // Enter dispara no keydown; espaço só previne a rolagem no
  // keydown e dispara no keyup, como o botão de verdade.
  const activateActionOnKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      event.currentTarget.click();
    }
    if (event.key === ' ') event.preventDefault();
  };
  const activateActionOnKeyUp = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key === ' ') {
      event.preventDefault();
      event.currentTarget.click();
    }
  };

  const openNotification = async (notification: AppNotification) => {
    if (!notification.read) {
      // Otimista no cache; navegar mesmo se marcar como lida falhar.
      markRead.mutate(notification.publicId);
    }
    close();
    if (notification.type === 'MODERATION' && !notification.postPublicId) {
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
      `/post/${notification.postPublicId}${notification.commentPublicId ? `?comment=${notification.commentPublicId}` : ''}`,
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

  const panelContent = (
    <>
      <Styled.Header>
        <Styled.Title>Notificações</Styled.Title>
        {unread > 0 && (
          <Styled.Ghost type="button" onClick={() => void readAll()}>
            Marcar todas como lidas
          </Styled.Ghost>
        )}
      </Styled.Header>
      {loading && <NotificationSkeleton count={4} />}
      {!loading && !list.isError && items.length === 0 && (
        <Styled.Message>Nenhuma notificação por aqui.</Styled.Message>
      )}
      {items.map((notification) => (
        <Styled.Item
          key={notification.publicId}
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
            <img src={avatarUrl(notification.actor)} alt="" />
          </ProfileLink>
          <Styled.ItemText>
            <ProfileLink
              username={notification.actor?.username}
              onNavigate={close}
            >
              {notification.actor?.fullName ?? 'Alguém'}
            </ProfileLink>
            <Styled.ItemAction
              role="button"
              tabIndex={0}
              onClick={() => void openNotification(notification)}
              onKeyDown={activateActionOnKeyDown}
              onKeyUp={activateActionOnKeyUp}
            >
              {notificationSuffix(notification)}
            </Styled.ItemAction>
            {/* O tempo é bloco irmão da frase, nunca filho do botão
                inline da ação: bloco dentro de inline quebrava a
                frase na renderização (#1155). */}
            <small>{timeDifference(notification.createdAt)}</small>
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
          {list.isFetchingNextPage && <NotificationSkeleton count={1} />}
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
    </>
  );

  return (
    <Styled.Wrapper ref={wrapperRef}>
      <Styled.BellButton
        ref={bellRef}
        type="button"
        $withLabel={withLabel}
        aria-label={
          unread > 0 ? `Notificações, ${unread} não lidas` : 'Notificações'
        }
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
      >
        <Styled.IconWrap>
          <FiBell aria-hidden="true" />
          {unread > 0 && (
            <Styled.Badge $withLabel={withLabel}>
              {unread > 99 ? '99+' : unread}
            </Styled.Badge>
          )}
        </Styled.IconWrap>
        {withLabel && <span>Notificações</span>}
      </Styled.BellButton>
      {open && !useSheet && (
        <Styled.Dropdown
          ref={dropdownRef}
          $withLabel={withLabel}
          role="menu"
          aria-label="Notificações"
        >
          {panelContent}
        </Styled.Dropdown>
      )}
      {useSheet &&
        createPortal(
          <Styled.Sheet ref={sheetRef} role="menu" aria-label="Notificações">
            <Styled.SheetScroll ref={dropdownRef}>
              {panelContent}
            </Styled.SheetScroll>
            {tipLeft !== null && (
              <Styled.Tip
                data-tip
                style={{ left: `${tipLeft}px` }}
                aria-hidden="true"
              />
            )}
          </Styled.Sheet>,
          document.body,
        )}
    </Styled.Wrapper>
  );
};
