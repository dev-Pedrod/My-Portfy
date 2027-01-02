import { act, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type AuthState } from '../../../auth/store';
import serverDownArt from '../../../../assets/images/server-down.svg';
import { clearFollowQueue } from '../../../social/follows/queue';
import { ToastProvider } from '../../../../shared/ui/toast';
import { getCurrentUser } from '../../../profile/api/user';
import type { User } from '../../../../shared/types/user';
import { getAllPosts } from '../../api/posts';
import {
  getDiscoverCreators,
  type DiscoverableCreator,
} from '../../api/discover';
import { renderWithProviders, seedAuth } from '../../../../test/render';
import type { Post } from '../../types/post';
import { FeedPage } from '.';

vi.mock('../../api/posts', () => ({
  getPostById: vi.fn(),
  getAllPosts: vi.fn(),
  deletePost: vi.fn(),
}));

// Descoberta fora do feed (#1061): padrão vazio; cada cenário da
// reserva sobrescreve a resposta.
vi.mock('../../api/discover', () => ({
  getDiscoverCreators: vi.fn(async () => []),
}));

// O aviso de e-mail não confirmado (#1057) lê o "me": dublê
// controlável para os cenários confirmado/não confirmado.
vi.mock('../../../profile/api/user', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('../../../profile/api/user')>();
  return { ...original, getCurrentUser: vi.fn() };
});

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

// Corte de viewport sob controle do teste (#974): falso = desktop
// (o cartão do perfil monta), verdadeiro = celular (não monta).
const mobileViewportMock = vi.hoisted(() => ({ value: false }));
vi.mock('../../../../shared/ui/useMobileViewport', () => ({
  useMobileViewport: () => mobileViewportMock.value,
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
    mobileViewportMock.value = false;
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
      '/p/maria',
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

describe('FeedPage - sugestões de criadores (#935)', () => {
  const followedPost: Post = {
    publicId: 'post-4',
    title: 'Projeto do Carlos',
    content: 'Um projeto de quem a Maria já segue.',
    author: {
      publicId: 'user-5',
      username: 'carlos',
      fullName: 'Carlos',
      followedByMe: true,
    } as Post['author'],
    categories: [],
  };
  const ownPost: Post = {
    publicId: 'post-5',
    title: 'Projeto da Maria',
    content: 'Post da própria usuária logada.',
    author: {
      publicId: 'user-1',
      username: 'maria',
      fullName: 'Maria',
    } as Post['author'],
    categories: [],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    clearFollowQueue();
  });

  it('não sugere quem já é seguido nem o próprio usuário; sugere quem não segue', async () => {
    vi.mocked(getAllPosts).mockResolvedValue({
      content: [followedPost, ownPost, posts[0]],
    } as never);
    renderFeed();

    expect(await screen.findByText('Projeto do Carlos')).toBeInTheDocument();
    // A coluna direita some no CSS abaixo de 1180px e o jsdom roda
    // estreito: as consultas por papel pedem `hidden: true`.
    const card = within(screen.getByLabelText('Sugestões da comunidade'));
    expect(card.getByText('@joao')).toBeInTheDocument();
    expect(
      card.getByRole('button', { name: 'Seguir João', hidden: true }),
    ).toBeInTheDocument();
    expect(card.queryByText('@carlos')).not.toBeInTheDocument();
    expect(card.queryByText('@maria')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Deixar de seguir Carlos' }),
    ).not.toBeInTheDocument();
  });

  it('no Seguindo vazio, também não sugere quem já é seguido', async () => {
    vi.mocked(getAllPosts).mockImplementation(async (params) =>
      params?.scope === 'following'
        ? ({ content: [] } as never)
        : ({ content: [followedPost, posts[0]] } as never),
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
      await screen.findByRole('button', { name: 'Seguir João' }),
    ).toBeInTheDocument();
    // Sem posts na lista, o @carlos só poderia aparecer nas
    // sugestões do vazio — é justamente o defeito da #935.
    expect(screen.queryByText('@carlos')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Deixar de seguir Carlos' }),
    ).not.toBeInTheDocument();
  });

  it('seguir pela lista de sugestões tira a pessoa da lista na hora (otimista)', async () => {
    vi.mocked(getAllPosts).mockResolvedValue({
      content: posts,
    } as never);
    renderFeed();

    expect(await screen.findByText('Meu projeto em React')).toBeInTheDocument();
    const card = within(screen.getByLabelText('Sugestões da comunidade'));
    // fireEvent porque a coluna está display:none na largura do
    // jsdom (o userEvent recusa elemento oculto); o clique cai no
    // mesmo onClick do botão.
    fireEvent.click(
      card.getByRole('button', { name: 'Seguir João', hidden: true }),
    );

    expect(card.queryByText('@joao')).not.toBeInTheDocument();
    expect(
      card.getByRole('button', { name: 'Seguir Ana', hidden: true }),
    ).toBeInTheDocument();
  });
});

describe('FeedPage - descoberta de criadores (#1061)', () => {
  const ownPost: Post = {
    publicId: 'post-6',
    title: 'Projeto da Maria',
    content: 'Post da própria usuária logada.',
    author: {
      publicId: 'user-1',
      username: 'maria',
      fullName: 'Maria',
    } as Post['author'],
    categories: [],
  };
  const followedPost: Post = {
    publicId: 'post-7',
    title: 'Projeto do Carlos',
    content: 'Um projeto de quem a Maria já segue.',
    author: {
      publicId: 'user-5',
      username: 'carlos',
      fullName: 'Carlos',
      followedByMe: true,
    } as Post['author'],
    categories: [],
  };
  const discovered: DiscoverableCreator[] = [
    {
      publicId: 'user-9',
      username: 'luiza',
      fullName: 'Luiza',
      followedByMe: false,
    } as DiscoverableCreator,
    {
      publicId: 'user-10',
      username: 'pedro',
      fullName: 'Pedro',
      followedByMe: false,
    } as DiscoverableCreator,
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    clearFollowQueue();
    mobileViewportMock.value = false;
    vi.mocked(getDiscoverCreators).mockResolvedValue([]);
  });

  it('derivação vazia busca fora do feed e pinta os criadores no cartão', async () => {
    vi.mocked(getAllPosts).mockResolvedValue({
      content: [ownPost, followedPost],
    } as never);
    vi.mocked(getDiscoverCreators).mockResolvedValue(discovered);
    renderFeed();

    expect(await screen.findByText('Projeto do Carlos')).toBeInTheDocument();
    const card = within(screen.getByLabelText('Sugestões da comunidade'));
    expect(await card.findByText('@luiza')).toBeInTheDocument();
    expect(
      card.getByRole('button', { name: 'Seguir Luiza', hidden: true }),
    ).toBeInTheDocument();
    expect(card.getByText('@pedro')).toBeInTheDocument();
    expect(getDiscoverCreators).toHaveBeenCalledTimes(1);
  });

  it('derivação com nomes não chama a descoberta', async () => {
    vi.mocked(getAllPosts).mockResolvedValue({
      content: posts,
    } as never);
    renderFeed();

    expect(await screen.findByText('Meu projeto em React')).toBeInTheDocument();
    const card = within(screen.getByLabelText('Sugestões da comunidade'));
    expect(await card.findByText('@joao')).toBeInTheDocument();
    expect(getDiscoverCreators).not.toHaveBeenCalled();
  });

  it('lista parcial derivada (1 nome) também não chama a descoberta', async () => {
    vi.mocked(getAllPosts).mockResolvedValue({
      content: [posts[0]],
    } as never);
    renderFeed();

    expect(await screen.findByText('Meu projeto em React')).toBeInTheDocument();
    const card = within(screen.getByLabelText('Sugestões da comunidade'));
    expect(await card.findByText('@joao')).toBeInTheDocument();
    expect(getDiscoverCreators).not.toHaveBeenCalled();
  });

  it('seguir pela reserva tira o criador do cartão na hora (otimista)', async () => {
    vi.mocked(getAllPosts).mockResolvedValue({
      content: [ownPost, followedPost],
    } as never);
    vi.mocked(getDiscoverCreators).mockResolvedValue(discovered);
    renderFeed();

    const card = within(screen.getByLabelText('Sugestões da comunidade'));
    expect(await card.findByText('@luiza')).toBeInTheDocument();
    fireEvent.click(
      card.getByRole('button', { name: 'Seguir Luiza', hidden: true }),
    );

    expect(card.queryByText('@luiza')).not.toBeInTheDocument();
    expect(card.getByText('@pedro')).toBeInTheDocument();
  });

  it('sem ninguém na reserva, vale a mensagem de reserva do cartão', async () => {
    vi.mocked(getAllPosts).mockResolvedValue({
      content: [ownPost, followedPost],
    } as never);
    vi.mocked(getDiscoverCreators).mockResolvedValue([]);
    renderFeed();

    expect(await screen.findByText('Projeto do Carlos')).toBeInTheDocument();
    const card = within(screen.getByLabelText('Sugestões da comunidade'));
    expect(
      await card.findByText(
        'Publique e interaja para conhecer outros criadores.',
      ),
    ).toBeInTheDocument();
    expect(getDiscoverCreators).toHaveBeenCalledTimes(1);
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

describe('FeedPage - celular sem o bloco do perfil (#974)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    mobileViewportMock.value = true;
    vi.mocked(getAllPosts).mockResolvedValue({
      content: posts,
    } as never);
  });

  afterEach(() => {
    mobileViewportMock.value = false;
  });

  it('logado: o feed abre nas abas, sem o cartão do perfil', async () => {
    renderFeed();

    expect(await screen.findByText('Meu projeto em React')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Geral' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Seu perfil')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Meu portfólio' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Editar portfólio' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Salvos' }),
    ).not.toBeInTheDocument();
  });

  it('visitante: o convite a entrar também não aparece no celular', async () => {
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
    expect(screen.getByRole('button', { name: 'Geral' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Visitante')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Entrar para interagir' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Criar conta grátis' }),
    ).not.toBeInTheDocument();
  });
});

describe('FeedPage - e-mail não confirmado (#1057)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    mobileViewportMock.value = false;
    vi.mocked(getAllPosts).mockResolvedValue({
      content: posts,
    } as never);
  });

  it('sem confirmação, o feed carrega e o aviso amigável fica por cima', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      username: 'maria',
      fullName: 'Maria',
      email: 'maria@example.com',
      emailConfirmed: false,
    } as User);
    renderFeed();
    // O conteúdo carrega normalmente (a leitura é livre)...
    expect(await screen.findByText('Meu projeto em React')).toBeInTheDocument();
    // ...e o aviso aparece por cima, sem bloquear nada.
    expect(
      await screen.findByText(/enviamos o link para/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /reenviar e-mail/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /trocar e-mail/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/não foi possível carregar o feed/i),
    ).not.toBeInTheDocument();
  });

  it('com a conta confirmada, nenhum aviso aparece', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      username: 'maria',
      fullName: 'Maria',
      email: 'maria@example.com',
      emailConfirmed: true,
    } as User);
    renderFeed();
    expect(await screen.findByText('Meu projeto em React')).toBeInTheDocument();
    expect(screen.queryByText(/enviamos o link para/i)).not.toBeInTheDocument();
  });

  it('erro 500 continua com a mensagem genérica de carregamento', async () => {
    vi.mocked(getAllPosts).mockRejectedValue(
      new AxiosError('Server Error', 'ERR_BAD_RESPONSE', undefined, undefined, {
        status: 500,
        statusText: 'Internal Server Error',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {},
      }),
    );
    renderFeed();
    expect(
      await screen.findByText(/não foi possível carregar o feed/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/enviamos o link para/i)).not.toBeInTheDocument();
  });

  it('erro de carregamento mostra ilustração e o botão tenta de novo de verdade (#1054)', async () => {
    vi.mocked(getAllPosts).mockRejectedValue(
      new AxiosError('Server Error', 'ERR_BAD_RESPONSE', undefined, undefined, {
        status: 500,
        statusText: 'Internal Server Error',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {},
      }),
    );
    const { container } = renderFeed();
    expect(
      await screen.findByText('Não foi possível carregar o feed.'),
    ).toBeInTheDocument();
    // Ilustração "Server down" do ErrorState.
    const illustrations = Array.from(container.querySelectorAll('img')).map(
      (img) => img.getAttribute('src'),
    );
    expect(illustrations).toContain(serverDownArt);
    expect(screen.queryByText('Meu projeto em React')).not.toBeInTheDocument();

    // O botão refaz a busca: com a API de volta, o feed carrega.
    vi.mocked(getAllPosts).mockResolvedValue({
      content: posts,
    } as never);
    await userEvent.click(
      screen.getByRole('button', { name: 'Tentar novamente' }),
    );
    expect(await screen.findByText('Meu projeto em React')).toBeInTheDocument();
    expect(
      screen.queryByText('Não foi possível carregar o feed.'),
    ).not.toBeInTheDocument();
  });
});
