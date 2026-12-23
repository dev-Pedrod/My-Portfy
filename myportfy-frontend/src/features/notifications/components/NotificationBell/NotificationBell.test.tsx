import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../../test/render';
import { NotificationBell } from '.';

const markRead = vi.fn();
const getNotifications = vi.hoisted(() => vi.fn());

vi.mock('../../api/notifications', () => ({
  getNotifications,
  getUnreadCount: vi.fn(async () => 1),
  markNotificationRead: vi.fn(async () => markRead()),
  markAllNotificationsRead: vi.fn(async () => undefined),
}));

function notification(id: number, name: string) {
  return {
    id,
    type: 'POST_COMMENT',
    actor: { id: id + 100, username: `user${id}`, fullName: name },
    actorCount: 1,
    postId: 12,
    postPublicId: 'post-public-12',
    postTitle: 'Teste',
    commentId: 34,
    commentPublicId: 'comment-public-34',
    read: false,
    createdAt: new Date().toISOString(),
  };
}

const LocationProbe = () => {
  const location = useLocation();
  return <p>{`${location.pathname}${location.search}`}</p>;
};

describe('NotificationBell', () => {
  beforeEach(() => {
    getNotifications.mockReset();
    getNotifications.mockResolvedValue({
      items: [notification(5, 'Cecilia Xavier')],
      nextCursor: null,
    });
  });

  it('clique na notificação marca lida e leva ao post com o comentário', async () => {
    renderWithProviders(
      <Routes>
        <Route path="/" element={<NotificationBell />} />
        <Route path="/post/:id" element={<LocationProbe />} />
      </Routes>,
    );

    await userEvent.click(
      await screen.findByRole('button', { name: /Notificações/ }),
    );
    await userEvent.click(
      await screen.findByRole('button', { name: /comentou na sua publicação/ }),
    );

    expect(
      await screen.findByText('/post/post-public-12?comment=comment-public-34'),
    ).toBeInTheDocument();
    expect(markRead).toHaveBeenCalled();
  });

  it('deep link do e-mail (?notifications=1) abre o dropdown direto', async () => {
    renderWithProviders(<NotificationBell />, '/feed?notifications=1');

    expect(await screen.findByText('Cecilia Xavier')).toBeInTheDocument();
    expect(getNotifications).toHaveBeenCalledWith(undefined);
  });

  it('abre com a primeira página e carrega a próxima ao rolar, sem duplicar', async () => {
    let onIntersect: IntersectionObserverCallback = () => undefined;
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: IntersectionObserverCallback) {
          onIntersect = callback;
        }
        observe() {}
        disconnect() {}
        unobserve() {}
      },
    );
    getNotifications.mockImplementation(async (cursor?: string) =>
      cursor
        ? {
            // id 4 repetido de propósito: dedupe no cliente.
            items: [notification(4, 'Bruno'), notification(3, 'Carla')],
            nextCursor: null,
          }
        : {
            items: [notification(5, 'Ana'), notification(4, 'Bruno')],
            nextCursor: 'cursor-2',
          },
    );

    renderWithProviders(<NotificationBell />);
    await userEvent.click(
      await screen.findByRole('button', { name: /Notificações/ }),
    );
    expect(await screen.findByText('Ana')).toBeInTheDocument();
    expect(screen.queryByText('Carla')).not.toBeInTheDocument();
    expect(getNotifications).toHaveBeenCalledTimes(1);
    expect(getNotifications).toHaveBeenCalledWith(undefined);

    act(() => {
      onIntersect(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      );
    });

    expect(await screen.findByText('Carla')).toBeInTheDocument();
    expect(screen.getAllByText('Bruno')).toHaveLength(1);
    expect(getNotifications).toHaveBeenCalledWith('cursor-2');
    expect(
      await screen.findByText('Você viu todas as notificações.'),
    ).toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});
