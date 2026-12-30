import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
} from 'vitest';

import { renderWithProviders, seedAuth } from '../../../../test/render';
import { ToastProvider } from '../../../../shared/ui/toast';
import type { AuthState } from '../../../auth/store';
import {
  getPendingReaction,
  resetReactionQueue,
} from '../../../engagement/reactions/queue';
import type { Post } from '../../../feed/types/post';
import { searchSection } from '../../api/search';
import {
  DEFAULT_SEARCH_FILTERS,
  type PortfolioResult,
  type SearchFilters,
  type SearchPage as SearchPageData,
  type SearchSectionType,
  type UserResult,
} from '../../types/search';
import { SearchPage } from '.';

vi.mock('../../api/search', () => ({ searchSection: vi.fn() }));
vi.mock('../../../../routes/layout/Navbar', () => ({ Navbar: () => null }));
vi.mock('../../../../routes/layout/Sidebar', () => ({ Sidebar: () => null }));

// #1144: a barra de filtros lê as categorias das postagens pela
// mesma chamada do feed.
vi.mock('../../../feed/api/categories', () => ({
  getCategories: vi.fn(async () => [
    { id: 7, name: 'Tecnologia', posts: [] },
    { id: 9, name: 'Design', posts: [] },
  ]),
}));

// O componente de post do feed (#1141) lê estas APIs quando a
// seção de postagens monta: mesmos mocks do teste dele.
vi.mock('../../../engagement/api/interactions', () => ({
  getPostReactions: vi.fn(),
  getComments: vi.fn(async () => ({ items: [], nextCursor: null })),
  getReplies: vi.fn(),
  createComment: vi.fn(),
  updateComment: vi.fn(),
  deleteComment: vi.fn(),
}));

vi.mock('../../../feed/api/posts', () => ({
  getPostById: vi.fn(),
  deletePost: vi.fn(),
  updatePost: vi.fn(),
}));

const navigateMock = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const original = await importOriginal<typeof import('react-router-dom')>();
  return { ...original, useNavigate: () => navigateMock };
});

type SectionResult =
  | SearchPageData<UserResult>
  | SearchPageData<Post>
  | SearchPageData<PortfolioResult>;

const searchSectionMock = searchSection as unknown as Mock<
  (
    q: string,
    type: SearchSectionType,
    page: number,
    filters: SearchFilters,
    signal?: AbortSignal,
  ) => Promise<SectionResult>
>;

const authValue: AuthState = {
  user: { publicId: 'user-1', username: 'maria' } as AuthState['user'],
  authenticated: true,
  loading: false,
  login: vi.fn(async () => undefined),
  logout: vi.fn(async () => undefined),
  setUser: vi.fn(),
  restore: vi.fn(),
};

function pageWith<T>(content: T[], hasNext = false, page = 0) {
  return { content, page, size: 5, hasNext };
}

const emptyPage = pageWith([]);

const userResult: UserResult = {
  publicId: 'user-2',
  username: 'reactdev',
  fullName: 'React Dev',
  headline: 'Front',
};

const portfolioResult: PortfolioResult = {
  publicId: 'portfolio-3',
  username: 'maria',
  displayName: 'Maria',
  headline: 'Especialista React',
};

// #1141: o item de postagem é o post do feed, na forma que o
// PostComponent consome (autor aninhado, categorias por nome).
const postResult: Post = {
  publicId: 'post-4',
  title: 'Guia de React',
  content: 'Hooks na pratica',
  author: {
    publicId: 'user-2',
    username: 'maria',
    fullName: 'Maria',
  } as Post['author'],
  categories: [{ name: 'Tecnologia' }] as Post['categories'],
  reactionCount: 2,
  commentCount: 1,
};

function mockAllSections() {
  searchSectionMock.mockImplementation(async (_q, type) => {
    if (type === 'users') return pageWith([userResult]);
    if (type === 'portfolios') return pageWith([portfolioResult]);
    return pageWith([postResult]);
  });
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function renderSearch(path: string) {
  return renderWithProviders(
    <>
      {seedAuth(authValue)}
      <ToastProvider>
        <SearchPage />
      </ToastProvider>
    </>,
    path,
  );
}

/** Fixa a viewport do useMobileViewport (#1109): narrow = celular. */
function stubViewport(narrow: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: narrow,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  }));
}

function callsFor(type: SearchSectionType) {
  return searchSectionMock.mock.calls.filter(([, called]) => called === type);
}

describe('SearchPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    resetReactionQueue();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // #837: a tela não faz mais a chamada única type=all.
  it('dispara uma chamada por tipo em paralelo e nunca pede type=all', async () => {
    mockAllSections();
    renderSearch('/busca?q=react');
    expect(await screen.findByText('React Dev')).toBeInTheDocument();
    // #839: cada chamada leva o AbortSignal da query para o axios.
    expect(searchSectionMock).toHaveBeenCalledWith(
      'react',
      'users',
      0,
      DEFAULT_SEARCH_FILTERS,
      expect.any(AbortSignal),
    );
    expect(searchSectionMock).toHaveBeenCalledWith(
      'react',
      'posts',
      0,
      DEFAULT_SEARCH_FILTERS,
      expect.any(AbortSignal),
    );
    expect(searchSectionMock).toHaveBeenCalledWith(
      'react',
      'portfolios',
      0,
      DEFAULT_SEARCH_FILTERS,
      expect.any(AbortSignal),
    );
    const requestedTypes: string[] = searchSectionMock.mock.calls.map(
      ([, type]) => String(type),
    );
    expect(requestedTypes).not.toContain('all');
  });

  it('mostra usuários, portfólios e postagens do servidor', async () => {
    mockAllSections();
    renderSearch('/busca?q=react');
    expect(await screen.findByText('React Dev')).toBeInTheDocument();
    expect(screen.getByText('Especialista React')).toBeInTheDocument();
    // #1141: a postagem é o componente do feed, com a barra de
    // interações dele (reagir e comentários), não um link simples.
    const postsRegion = screen.getByRole('region', { name: 'Postagens' });
    expect(within(postsRegion).getByText('Guia de React')).toBeInTheDocument();
    expect(
      within(postsRegion).getByRole('button', { name: 'Comentários, 1' }),
    ).toBeInTheDocument();
    expect(
      within(postsRegion).getByRole('button', {
        name: /Reagir à publicação/,
      }),
    ).toBeInTheDocument();
  });

  // #837: cada seção pinta quando a sua chamada volta.
  it('pinta a seção pronta sem esperar a seção lenta', async () => {
    const portfolios = deferred<SectionResult>();
    searchSectionMock.mockImplementation((_q, type) => {
      if (type === 'portfolios') return portfolios.promise;
      if (type === 'users') return Promise.resolve(pageWith([userResult]));
      return Promise.resolve(pageWith([postResult]));
    });
    renderSearch('/busca?q=react');

    expect(await screen.findByText('React Dev')).toBeInTheDocument();
    expect(screen.getByText('Guia de React')).toBeInTheDocument();
    const portfoliosRegion = screen.getByRole('region', {
      name: 'Portfólios',
    });
    expect(within(portfoliosRegion).getByRole('status')).toBeInTheDocument();
    expect(
      within(portfoliosRegion).queryByText('Especialista React'),
    ).not.toBeInTheDocument();

    portfolios.resolve(pageWith([portfolioResult]));
    expect(
      await within(portfoliosRegion).findByText('Especialista React'),
    ).toBeInTheDocument();
  });

  // #837: a falha é da seção, e o tentar-de-novo também.
  it('erro de uma seção não derruba as outras e o retry é só dela', async () => {
    let portfolioAttempts = 0;
    searchSectionMock.mockImplementation(async (_q, type) => {
      if (type === 'portfolios') {
        portfolioAttempts += 1;
        if (portfolioAttempts === 1) throw new Error('falha simulada');
        return pageWith([portfolioResult]);
      }
      if (type === 'users') return pageWith([userResult]);
      return pageWith([postResult]);
    });
    renderSearch('/busca?q=react');

    expect(await screen.findByText('React Dev')).toBeInTheDocument();
    expect(screen.getByText('Guia de React')).toBeInTheDocument();
    const portfoliosRegion = screen.getByRole('region', {
      name: 'Portfólios',
    });
    fireEvent.click(
      within(portfoliosRegion).getByRole('button', {
        name: 'Tentar novamente',
      }),
    );

    expect(
      await within(portfoliosRegion).findByText('Especialista React'),
    ).toBeInTheDocument();
    expect(callsFor('portfolios')).toHaveLength(2);
    expect(callsFor('users')).toHaveLength(1);
    expect(callsFor('posts')).toHaveLength(1);
  });

  // #837: "ver mais" busca a próxima página só da seção clicada.
  it('"ver mais" pagina só a seção clicada e acrescenta os resultados', async () => {
    const secondUser: UserResult = {
      publicId: 'user-9',
      username: 'reactfan',
      fullName: 'React Fan',
    };
    searchSectionMock.mockImplementation(async (_q, type, page) => {
      if (type === 'users') {
        return page === 0
          ? pageWith([userResult], true, 0)
          : pageWith([secondUser], false, 1);
      }
      if (type === 'portfolios') return pageWith([portfolioResult]);
      return pageWith([postResult]);
    });
    renderSearch('/busca?q=react');

    expect(await screen.findByText('React Dev')).toBeInTheDocument();
    const usersRegion = screen.getByRole('region', { name: 'Usuários' });
    fireEvent.click(
      within(usersRegion).getByRole('button', { name: 'Ver mais' }),
    );

    expect(await screen.findByText('React Fan')).toBeInTheDocument();
    expect(screen.getByText('React Dev')).toBeInTheDocument();
    expect(searchSectionMock).toHaveBeenCalledWith(
      'react',
      'users',
      1,
      DEFAULT_SEARCH_FILTERS,
      expect.any(AbortSignal),
    );
    expect(callsFor('posts').every(([, , page]) => page === 0)).toBe(true);
    expect(callsFor('portfolios').every(([, , page]) => page === 0)).toBe(true);
  });

  it('aba de um tipo busca só aquele tipo', async () => {
    mockAllSections();
    renderSearch('/busca?q=react&type=users');
    expect(await screen.findByText('React Dev')).toBeInTheDocument();
    expect(callsFor('users')).toHaveLength(1);
    expect(callsFor('posts')).toHaveLength(0);
    expect(callsFor('portfolios')).toHaveLength(0);
  });

  // #1141: postagem sem título no componente do feed mostra o
  // texto como corpo (não há link de título do cartão antigo).
  it('postagem sem título mostra o texto e o autor do feed', async () => {
    searchSectionMock.mockImplementation(async (_q, type) => {
      if (type === 'posts') {
        return pageWith([
          {
            publicId: 'post-7',
            title: '',
            content: 'carro',
            author: {
              publicId: 'user-2',
              username: 'maria',
              fullName: 'Maria',
            } as Post['author'],
            categories: [{ name: 'Geral' }] as Post['categories'],
            reactionCount: 1,
            commentCount: 0,
          },
        ]);
      }
      return emptyPage;
    });
    renderSearch('/busca?q=carro&type=posts');
    expect(await screen.findByText('carro')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Ver perfil de Maria' }),
    ).toHaveAttribute('href', '/u/maria');
    // Sem foto da publicação: só o avatar do autor aparece como imagem.
    expect(document.querySelectorAll('img')).toHaveLength(1);
  });

  // #1141: reagir a partir da busca usa a mesma fila de reações
  // do feed (clique direto no botão curte com coração).
  it('reagir a partir da busca enfileira a reação como no feed', async () => {
    mockAllSections();
    renderSearch('/busca?q=react&type=posts');
    const postsRegion = screen.getByRole('region', { name: 'Postagens' });
    await userEvent.click(
      await within(postsRegion).findByRole('button', {
        name: /Reagir à publicação/,
      }),
    );
    await waitFor(() =>
      expect(getPendingReaction({ kind: 'POST', id: 'post-4' })?.desired).toBe(
        '❤️',
      ),
    );
  });

  // #1141: abrir a publicação a partir da busca navega como no
  // feed (no celular, o título abre o detalhe com fundo).
  it('abrir a publicação a partir da busca navega como no feed', async () => {
    stubViewport(true);
    mockAllSections();
    renderSearch('/busca?q=react&type=posts');
    navigateMock.mockClear();
    const postsRegion = screen.getByRole('region', { name: 'Postagens' });
    await userEvent.click(
      await within(postsRegion).findByRole('button', {
        name: 'Guia de React',
      }),
    );
    expect(navigateMock).toHaveBeenCalledWith(
      '/post/post-4',
      expect.objectContaining({ state: expect.anything() }),
    );
  });

  // #839: o mínimo é 3 caracteres — abaixo disso a tela mostra a
  // ajuda e nenhuma chamada sai.
  it('termo com menos de 3 letras mostra a ajuda e não dispara chamada', async () => {
    renderSearch('/busca?q=re');
    expect(
      await screen.findByText('Digite pelo menos 3 letras para buscar.'),
    ).toBeInTheDocument();
    expect(searchSectionMock).not.toHaveBeenCalled();
  });

  // #839: com 3 caracteres a busca dispara normalmente.
  it('termo com 3 letras busca normalmente', async () => {
    mockAllSections();
    renderSearch('/busca?q=rea');
    expect(await screen.findByText('React Dev')).toBeInTheDocument();
    expect(callsFor('users')).toHaveLength(1);
    expect(callsFor('posts')).toHaveLength(1);
    expect(callsFor('portfolios')).toHaveLength(1);
  });

  it('estado vazio quando nada é encontrado', async () => {
    searchSectionMock.mockResolvedValue(emptyPage);
    renderSearch('/busca?q=xyz');
    expect(await screen.findByText(/Nenhum resultado/)).toBeInTheDocument();
  });

  // #1144: ordenar por data refaz as buscas das seções visíveis
  // com o sort novo, da primeira página.
  it('ordenar por "Mais recentes" refaz a busca com sort newest (#1144)', async () => {
    mockAllSections();
    renderSearch('/busca?q=react');
    expect(await screen.findByText('React Dev')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Mais recentes' }));

    await waitFor(() =>
      expect(searchSectionMock).toHaveBeenCalledWith(
        'react',
        'users',
        0,
        { ...DEFAULT_SEARCH_FILTERS, sort: 'newest' },
        expect.any(AbortSignal),
      ),
    );
    expect(searchSectionMock).toHaveBeenCalledWith(
      'react',
      'posts',
      0,
      { ...DEFAULT_SEARCH_FILTERS, sort: 'newest' },
      expect.any(AbortSignal),
    );
    expect(
      screen.getByRole('button', { name: 'Mais recentes' }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  // #1144: o chip de categoria filtra as postagens pela categoria
  // escolhida; as outras seções não recebem o filtro como se fosse
  // delas (quem ignora é o servidor, a chamada leva o mesmo objeto).
  it('chip de categoria refaz a busca das postagens com a categoria (#1144)', async () => {
    mockAllSections();
    renderSearch('/busca?q=react&type=posts');
    expect(await screen.findByText('Guia de React')).toBeInTheDocument();

    const group = screen.getByRole('group', {
      name: 'Categoria das postagens',
    });
    fireEvent.click(within(group).getByRole('button', { name: 'Tecnologia' }));

    await waitFor(() =>
      expect(searchSectionMock).toHaveBeenCalledWith(
        'react',
        'posts',
        0,
        { ...DEFAULT_SEARCH_FILTERS, categoryId: 7 },
        expect.any(AbortSignal),
      ),
    );
  });

  // #1144: os interruptores de foto e de usuários viram os
  // parâmetros deles na chamada da própria seção.
  it('interruptores "Somente com foto" e de usuários ativam os filtros (#1144)', async () => {
    mockAllSections();
    renderSearch('/busca?q=react');
    expect(await screen.findByText('React Dev')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Somente com foto' }));
    await waitFor(() =>
      expect(searchSectionMock).toHaveBeenCalledWith(
        'react',
        'posts',
        0,
        { ...DEFAULT_SEARCH_FILTERS, hasPhoto: true },
        expect.any(AbortSignal),
      ),
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Somente com portfólio' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Somente quem não sigo' }),
    );
    await waitFor(() =>
      expect(searchSectionMock).toHaveBeenCalledWith(
        'react',
        'users',
        0,
        {
          ...DEFAULT_SEARCH_FILTERS,
          hasPhoto: true,
          onlyWithPortfolio: true,
          onlyNotFollowing: true,
        },
        expect.any(AbortSignal),
      ),
    );
  });

  // #1144: filtro na URL já nasce aplicado (busca compartilhável).
  it('filtros da URL já nascem aplicados (#1144)', async () => {
    mockAllSections();
    renderSearch(
      '/busca?q=react&type=users&sort=oldest&onlyWithPortfolio=true',
    );
    expect(await screen.findByText('React Dev')).toBeInTheDocument();
    expect(searchSectionMock).toHaveBeenCalledWith(
      'react',
      'users',
      0,
      { ...DEFAULT_SEARCH_FILTERS, sort: 'oldest', onlyWithPortfolio: true },
      expect.any(AbortSignal),
    );
    expect(
      screen.getByRole('button', { name: 'Mais antigos' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('button', { name: 'Somente com portfólio' }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  // #1144: a aba de portfólios não oferece filtro de categoria —
  // o modelo atual não guarda categoria de portfólio e a tela não
  // promete o que o servidor não tem.
  it('aba de portfólios não oferece categoria nem foto (#1144)', async () => {
    mockAllSections();
    renderSearch('/busca?q=react&type=portfolios');
    expect(await screen.findByText('Especialista React')).toBeInTheDocument();
    expect(
      screen.queryByRole('group', { name: 'Categoria das postagens' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Somente com foto' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Somente com portfólio' }),
    ).not.toBeInTheDocument();
    // A ordenação por data, que o servidor tem, aparece.
    expect(
      screen.getByRole('button', { name: 'Mais recentes' }),
    ).toBeInTheDocument();
  });
});
