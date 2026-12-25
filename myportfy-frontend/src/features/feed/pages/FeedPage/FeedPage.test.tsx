import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { type AuthState } from '../../../auth/store';
import { ToastProvider } from '../../../../shared/ui/toast';
import { getAllPosts } from '../../api/posts';
import { renderWithProviders, seedAuth } from '../../../../test/render';
import type { Post } from '../../types/post';
import { FeedPage } from '.';

vi.mock('../../api/posts', () => ({
  getPostById: vi.fn(),
  getAllPosts: vi.fn(),
  deletePost: vi.fn(),
}));

// Navbar/Sidebar/PostInput fora do escopo: dublês mínimos.
vi.mock('../../../../routes/layout/Navbar', () => ({
  Navbar: () => null,
}));

vi.mock('../../../../routes/layout/Sidebar', () => ({
  Sidebar: () => null,
}));

vi.mock('../../components/PostInput', () => ({
  PostInputComponent: () => null,
}));

const authValue: AuthState = {
  user: { publicId: 'user-1', username: 'maria' } as AuthState['user'],
  authenticated: true,
  loading: false,
  login: vi.fn(async () => undefined),
  logout: vi.fn(async () => undefined),
  setUser: vi.fn(),
  restore: vi.fn(),
};

const posts: Post[] = [
  {
    publicId: 'post-1',
    title: 'Meu projeto em React',
    content: 'Lancei um projeto novo com React e TypeScript.',
    author: {
      publicId: 'user-2',
      username: 'joao',
      fullName: 'João',
    } as Post['author'],
    categories: [],
  },
  {
    publicId: 'post-2',
    title: 'Projeto em Vue',
    content: 'Outro projeto, agora com Vue.',
    author: {
      publicId: 'user-3',
      username: 'ana',
      fullName: 'Ana',
    } as Post['author'],
    categories: [],
  },
  {
    publicId: 'post-3',
    title: 'Feedback do meu React',
    content: 'Quero feedback sobre este layout em React.',
    author: {
      publicId: 'user-4',
      username: 'bia',
      fullName: 'Bia',
    } as Post['author'],
    categories: [],
  },
];

function renderFeed() {
  return renderWithProviders(
    <>
      {seedAuth(authValue)}
      <ToastProvider>
        <FeedPage />
      </ToastProvider>
    </>,
    '/feed',
  );
}

describe('FeedPage - filtros', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    vi.mocked(getAllPosts).mockResolvedValue({
      content: posts,
    } as never);
  });

  it('sem chips de tipo; só escopo e ordenação minimalistas', async () => {
    renderFeed();

    expect(await screen.findByText('Meu projeto em React')).toBeInTheDocument();
    for (const label of [
      'Todos',
      'Portfólio',
      'Feedback',
      'Inspiração',
      'Projetos',
    ]) {
      expect(
        screen.queryByRole('button', { name: label }),
      ).not.toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: 'Geral' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Mais recentes' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Feedback do meu React')).toBeInTheDocument();
  });

  it('layout em 3 colunas: perfil, posts e criadores sugeridos', async () => {
    renderFeed();
    expect(await screen.findByText('Meu projeto em React')).toBeInTheDocument();
    expect(screen.getByLabelText('Seu perfil')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Meu portfólio' })).toHaveAttribute(
      'href',
      '/maria',
    );
    expect(
      screen.getByRole('link', { name: 'Editar portfólio' }),
    ).toHaveAttribute('href', '/editor');
    expect(screen.getByText('Criadores para conhecer')).toBeInTheDocument();
    // Sem cabeçalho da página: nada de título/subtítulo/botão da faixa.
    expect(
      screen.queryByRole('heading', { name: 'Comunidade' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Compartilhe seu trabalho/),
    ).not.toBeInTheDocument();
    expect(screen.getAllByText('@joao').length).toBeGreaterThan(1);
    // Seguir fora da publicação: só nas sugestões, nunca no artigo.
    for (const article of screen.getAllByRole('article')) {
      expect(article.textContent).not.toContain('Seguir');
    }
    expect(screen.getAllByText('Seguir').length).toBeGreaterThan(0);
  });

  it('visitante sem login lê o feed e é convidado a entrar', async () => {
    renderWithProviders(
      <>
        {seedAuth({ ...authValue, user: null, authenticated: false })}
        <ToastProvider>
          <FeedPage />
        </ToastProvider>
      </>,
      '/feed',
    );

    expect(await screen.findByText('Meu projeto em React')).toBeInTheDocument();
    expect(screen.getByLabelText('Visitante')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Entrar para interagir' }),
    ).toHaveAttribute('href', '/signin');
    expect(
      screen.queryByRole('link', { name: 'Editar portfólio' }),
    ).not.toBeInTheDocument();
  });

  it('segmentado Geral | Seguindo troca o escopo e lembra a preferência', async () => {
    renderFeed();
    expect(await screen.findByText('Meu projeto em React')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Geral' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await userEvent.click(screen.getByRole('button', { name: 'Seguindo' }));

    expect(screen.getByRole('button', { name: 'Seguindo' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(window.localStorage.getItem('my-portfy:feed-scope')).toBe(
      'following',
    );
    expect(vi.mocked(getAllPosts)).toHaveBeenCalledWith(
      expect.objectContaining({ scope: 'following' }),
    );
  });

  it('feed Seguindo vazio sugere pessoas para seguir', async () => {
    vi.mocked(getAllPosts).mockImplementation(async (params) =>
      params?.scope === 'following'
        ? ({ content: [] } as never)
        : ({ content: posts } as never),
    );
    renderWithProviders(
      <>
        {seedAuth(authValue)}
        <ToastProvider>
          <FeedPage />
        </ToastProvider>
      </>,
      '/feed?scope=following',
    );

    expect(
      await screen.findByText('Seu feed Seguindo está vazio'),
    ).toBeInTheDocument();
    expect(
      (await screen.findAllByRole('button', { name: /^Seguir / })).length,
    ).toBeGreaterThan(0);
  });

  it('scroll infinito: a sentinela carrega a próxima página sozinha (#468)', async () => {
    // Vários observadores coexistem (sentinela, tracker de
    // impressões): o stub guarda todos e o disparo vale para todos,
    // como no navegador, em que cada um tem o próprio callback.
    const callbacks: IntersectionObserverCallback[] = [];
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: IntersectionObserverCallback) {
          callbacks.push(callback);
        }
        observe() {}
        disconnect() {}
        unobserve() {}
      },
    );
    vi.mocked(getAllPosts).mockImplementation((async (params: {
      cursor?: string;
    }) =>
      params?.cursor
        ? { content: [posts[2]], nextCursor: null }
        : { content: [posts[0]], nextCursor: 'cursor-2' }) as never);

    renderFeed();

    expect(await screen.findByText('Meu projeto em React')).toBeInTheDocument();
    expect(screen.queryByText('Feedback do meu React')).not.toBeInTheDocument();
    expect(vi.mocked(getAllPosts)).toHaveBeenCalledTimes(1);

    act(() => {
      for (const callback of callbacks) {
        callback(
          [{ isIntersecting: true } as IntersectionObserverEntry],
          {} as IntersectionObserver,
        );
      }
    });

    expect(
      await screen.findByText('Feedback do meu React'),
    ).toBeInTheDocument();
    expect(vi.mocked(getAllPosts)).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: 'cursor-2' }),
    );
    vi.unstubAllGlobals();
  });

  it('403 ao carregar o feed nao desloga (#50)', async () => {
    vi.mocked(getAllPosts).mockRejectedValue({
      isAxiosError: true,
      response: { status: 403, data: { message: 'Sem permissão.' } },
    });

    renderFeed();

    expect(
      await screen.findByText(/não foi possível carregar o feed/i),
    ).toBeInTheDocument();
    expect(authValue.logout).not.toHaveBeenCalled();
  });
});

describe('FeedPage - skeleton (#636)', () => {
  it('mostra o skeleton da lista durante a busca e troca pelo conteúdo', async () => {
    let resolveFeed: (value: unknown) => void = () => undefined;
    vi.mocked(getAllPosts).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveFeed = resolve as (value: unknown) => void;
        }) as never,
    );
    renderFeed();
    expect(await screen.findByRole('status', { name: '' })).toBeInTheDocument();
    expect(screen.getByText('Carregando publicações')).toBeInTheDocument();
    await act(async () => {
      resolveFeed({ content: [posts[0]], nextCursor: null });
    });
    expect(await screen.findByText('Meu projeto em React')).toBeInTheDocument();
    expect(
      screen.queryByText('Carregando publicações'),
    ).not.toBeInTheDocument();
  });
});
