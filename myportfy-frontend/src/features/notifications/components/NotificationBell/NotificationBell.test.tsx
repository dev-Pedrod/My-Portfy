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
    publicId: `notification-${id}`,
    type: 'POST_COMMENT',
    actor: { id: id + 100, username: `user${id}`, fullName: name },
    actorCount: 1,
    postPublicId: 'post-public-12',
    postTitle: 'Teste',
    commentPublicId: 'comment-public-34',
    read: false,
    createdAt: new Date().toISOString(),
  };
}

function followNotification(id: number, name: string) {
  return {
    publicId: `notification-${id}`,
    type: 'FOLLOW',
    actor: { id: id + 100, username: `user${id}`, fullName: name },
    actorCount: 1,
    postPublicId: null,
    postTitle: null,
    commentPublicId: null,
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

  // Regressão da #187 — coberto por este teste (auditoria #734).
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

  // A ação da frase é um span com role="button" (#1155): sem o
  // botão nativo, a ativação por teclado é do componente — Enter
  // e espaço abrem a notificação como o clique.
  it('teclado: Enter na ação da frase abre a notificação (#1155)', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <Routes>
        <Route path="/" element={<NotificationBell />} />
        <Route path="/post/:id" element={<LocationProbe />} />
      </Routes>,
    );

    await user.click(
      await screen.findByRole('button', { name: /Notificações/ }),
    );
    const action = await screen.findByRole('button', {
      name: /comentou na sua publicação/,
    });
    action.focus();
    await user.keyboard('{Enter}');

    expect(
      await screen.findByText('/post/post-public-12?comment=comment-public-34'),
    ).toBeInTheDocument();
    expect(markRead).toHaveBeenCalled();
  });

  it('teclado: espaço na ação da frase abre a notificação (#1155)', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <Routes>
        <Route path="/" element={<NotificationBell />} />
        <Route path="/post/:id" element={<LocationProbe />} />
      </Routes>,
    );

    await user.click(
      await screen.findByRole('button', { name: /Notificações/ }),
    );
    const action = await screen.findByRole('button', {
      name: /comentou na sua publicação/,
    });
    action.focus();
    await user.keyboard(' ');

    expect(
      await screen.findByText('/post/post-public-12?comment=comment-public-34'),
    ).toBeInTheDocument();
    expect(markRead).toHaveBeenCalled();
  });

  // Regressão da #1155: o tempo morava num <small> de bloco dentro
  // do botão inline da ação, aninhamento que o navegador quebrava
  // na renderização — na notificação de seguir, curta, o sufixo
  // ficava sozinho numa linha e o nome colava no tempo ("FysHá 15
  // horas"). E o botão nativo também não fragmenta com o texto:
  // caixa atômica, com nome comprido ele caía inteiro para a linha
  // de baixo e o sufixo ficava sozinho nela de novo (a jornada E2E
  // mediu uma linha inteira de distância do nome). Nome e sufixo
  // formam uma frase só, na mesma caixa de texto, e o tempo é um
  // bloco próprio, fora da ação.
  function expectItemTextStructure(action: HTMLElement, username: string) {
    const nameLink = screen.getByRole('link', {
      name: `Ver perfil de @${username}`,
    });
    const time = nameLink.parentElement?.querySelector('small');
    expect(time).not.toBeNull();
    expect(time).toHaveTextContent('Agora mesmo');
    // A ação é um span com role="button", nunca um <button> nativo:
    // o nativo é a caixa atômica que não quebra com a frase.
    expect(action.tagName).not.toBe('BUTTON');
    // O tempo não mora dentro da ação: é bloco irmão, depois da
    // frase, nunca colado no nome.
    expect(action.contains(time as Node)).toBe(false);
    expect(time?.closest('button')).toBeNull();
    expect(
      nameLink.compareDocumentPosition(action) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      action.compareDocumentPosition(time as Node) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  }

  it('notificação de seguir: nome e sufixo numa frase só e tempo em bloco próprio (#1155)', async () => {
    getNotifications.mockResolvedValue({
      items: [followNotification(7, 'Fys')],
      nextCursor: null,
    });
    renderWithProviders(<NotificationBell />);
    await userEvent.click(
      await screen.findByRole('button', { name: /Notificações/ }),
    );

    const action = await screen.findByRole('button', {
      name: /começou a seguir você/,
    });
    expect(action).toHaveTextContent(/^começou a seguir você\.$/);
    expectItemTextStructure(action, 'user7');
  });

  it('notificação de comentário: mesma estrutura de frase e tempo do item (#1155)', async () => {
    renderWithProviders(<NotificationBell />);
    await userEvent.click(
      await screen.findByRole('button', { name: /Notificações/ }),
    );

    const action = await screen.findByRole('button', {
      name: /comentou na sua publicação/,
    });
    expectItemTextStructure(action, 'user5');
  });

  it('com rótulo de menu, o sino mostra "Notificações" embaixo e o badge fica no sino (#558)', async () => {
    renderWithProviders(<NotificationBell withLabel />);
    const bell = await screen.findByRole('button', {
      name: /Notificações, 1 não lidas/,
    });
    // O rótulo visível mora dentro do botão, como nos itens de menu
    // da navbar; o badge (1 não lida) continua junto do sino.
    expect(bell).toHaveTextContent('Notificações');
    expect(bell.querySelector('span')?.textContent).toBe('1');
    await userEvent.click(bell);
    expect(await screen.findByText('Cecilia Xavier')).toBeInTheDocument();
  });

  it('tocar de novo no sino fecha o painel, e o terceiro toque reabre', async () => {
    const user = userEvent.setup();
    renderWithProviders(<NotificationBell />);
    const bell = await screen.findByRole('button', { name: /Notificações/ });

    await user.click(bell);
    expect(await screen.findByText('Cecilia Xavier')).toBeInTheDocument();

    await user.click(bell);
    expect(screen.queryByText('Cecilia Xavier')).not.toBeInTheDocument();

    await user.click(bell);
    expect(await screen.findByText('Cecilia Xavier')).toBeInTheDocument();
  });

  it('clique fora do painel fecha', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <>
        <NotificationBell />
        <button type="button">Fora do painel</button>
      </>,
    );
    const bell = await screen.findByRole('button', { name: /Notificações/ });
    await user.click(bell);
    expect(await screen.findByText('Cecilia Xavier')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Fora do painel' }));
    expect(screen.queryByText('Cecilia Xavier')).not.toBeInTheDocument();
  });

  it('clique no item da barra inferior não fecha pelo clique-fora (#608)', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <>
        <NotificationBell />
        <div data-notification-item="">
          <span>Item avisos</span>
        </div>
      </>,
    );
    const bell = await screen.findByRole('button', { name: /Notificações/ });
    await user.click(bell);
    expect(await screen.findByText('Cecilia Xavier')).toBeInTheDocument();

    // O mouseup no item é ignorado pelo fechamento por clique-fora:
    // quem alterna o painel é o clique no sino, repassado pelo item.
    await user.click(screen.getByText('Item avisos'));
    expect(screen.getByText('Cecilia Xavier')).toBeInTheDocument();
  });

  it('no celular abre como folha via portal, com a pontinha medida pelo sino', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: true,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    const rect = (left: number, width: number) =>
      ({
        x: left,
        y: 0,
        top: 0,
        bottom: 44,
        left,
        right: left + width,
        width,
        height: 44,
        toJSON: () => ({}),
      }) as DOMRect;
    const rectSpy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        // Sino visível com centro em 322px; folha com esquerda em 12px.
        if (this.tagName === 'BUTTON') return rect(300, 44);
        if (this.getAttribute('role') === 'menu') return rect(12, 366);
        return rect(0, 0);
      });
    try {
      const user = userEvent.setup();
      renderWithProviders(<NotificationBell />);
      const bell = await screen.findByRole('button', { name: /Notificações/ });
      await user.click(bell);

      const menu = await screen.findByRole('menu', { name: 'Notificações' });
      // Portal: a folha é filha direta do body, fora do wrapper do sino.
      expect(menu.parentElement).toBe(document.body);
      const tip = menu.querySelector('[data-tip]');
      expect(tip).not.toBeNull();
      // Centro do sino (322) menos a esquerda da folha (12) = 310.
      expect(tip).toHaveStyle({ left: '310px' });
      expect(await screen.findByText('Cecilia Xavier')).toBeInTheDocument();

      await user.click(bell);
      expect(
        screen.queryByRole('menu', { name: 'Notificações' }),
      ).not.toBeInTheDocument();
    } finally {
      rectSpy.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it('instância escondida no celular não vaza a folha para o body', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: true,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    // Todos os retângulos zerados: o sino desta instância está
    // escondido (sino do topo no celular), então nada de portal.
    const rectSpy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(
        () =>
          ({
            x: 0,
            y: 0,
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            width: 0,
            height: 0,
            toJSON: () => ({}),
          }) as DOMRect,
      );
    try {
      renderWithProviders(<NotificationBell />, '/feed?notifications=1');
      const menu = await screen.findByRole('menu', { name: 'Notificações' });
      expect(menu.parentElement).not.toBe(document.body);
      expect(menu.querySelector('[data-tip]')).toBeNull();
    } finally {
      rectSpy.mockRestore();
      vi.unstubAllGlobals();
    }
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
