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

// #1144: a folha de filtros lê as categorias das postagens pela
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

/**
 * #1160: os filtros moram na folha que o botão Filtros abre
 * (diálogo "Filtros da busca"); editar lá dentro não muda a URL
 * até o Aplicar.
 */
function openFilterSheet() {
  fireEvent.click(screen.getByRole('button', { name: /^filtros/i }));
  return screen.getByRole('dialog', { name: 'Filtros da busca' });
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

  // #1196: a chegada do clique na hashtag é a busca sem termo
  // com a categoria aplicada: a seção de postagens busca, o chip
  // da categoria aparece removível e a ajuda das 3 letras não.
  it('sem termo com categoria, lista as postagens da categoria (#1196)', async () => {
    mockAllSections();
    renderSearch('/busca?type=posts&categoryId=7');
    expect(await screen.findByText('Guia de React')).toBeInTheDocument();
    expect(searchSectionMock).toHaveBeenCalledWith(
      '',
      'posts',
      0,
      { ...DEFAULT_SEARCH_FILTERS, categoryId: 7 },
      expect.any(AbortSignal),
    );
    expect(
      screen.getByRole('button', { name: 'Remover filtro Tecnologia' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Digite pelo menos 3 letras para buscar.'),
    ).not.toBeInTheDocument();
  });

  // #1196: na aba Tudo sem termo, só as postagens disparam; as
  // outras seções esperam o termo mínimo, como no servidor.
  it('sem termo com categoria na aba Tudo só busca postagens (#1196)', async () => {
    mockAllSections();
    renderSearch('/busca?categoryId=7');
    expect(await screen.findByText('Guia de React')).toBeInTheDocument();
    expect(callsFor('posts')).toHaveLength(1);
    expect(callsFor('users')).toHaveLength(0);
    expect(callsFor('portfolios')).toHaveLength(0);
  });

  // #1229: o botão Filtros é fixo na tela: aparece mesmo sem termo
  // e sem filtro, junto do aviso das 3 letras (o relato do João: a
  // pesquisa abria sem botão nenhum para abrir os filtros).
  it('sem termo e sem filtro, o botão Filtros aparece junto do aviso (#1229)', async () => {
    renderSearch('/busca');
    expect(
      await screen.findByText('Digite pelo menos 3 letras para buscar.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Filtros' })).toBeInTheDocument();
    expect(searchSectionMock).not.toHaveBeenCalled();
  });

  // #1229: sem termo, o filtro de foto sustenta a seção de
  // postagens, como a categoria já fazia.
  it('sem termo com filtro de foto, lista as postagens com foto (#1229)', async () => {
    mockAllSections();
    renderSearch('/busca?type=posts&hasPhoto=true');
    expect(await screen.findByText('Guia de React')).toBeInTheDocument();
    expect(searchSectionMock).toHaveBeenCalledWith(
      '',
      'posts',
      0,
      { ...DEFAULT_SEARCH_FILTERS, hasPhoto: true },
      expect.any(AbortSignal),
    );
    expect(
      screen.queryByText('Digite pelo menos 3 letras para buscar.'),
    ).not.toBeInTheDocument();
  });

  // #1229: sem termo, o filtro de portfólio sustenta a seção de
  // usuários, e as outras seções não disparam.
  it('sem termo com filtro de portfólio, lista os usuários com portfólio (#1229)', async () => {
    mockAllSections();
    renderSearch('/busca?onlyWithPortfolio=true');
    expect(await screen.findByText('React Dev')).toBeInTheDocument();
    expect(callsFor('users')).toHaveLength(1);
    expect(callsFor('posts')).toHaveLength(0);
    expect(callsFor('portfolios')).toHaveLength(0);
    expect(
      screen.queryByText('Digite pelo menos 3 letras para buscar.'),
    ).not.toBeInTheDocument();
  });

  it('estado vazio quando nada é encontrado', async () => {
    searchSectionMock.mockResolvedValue(emptyPage);
    renderSearch('/busca?q=xyz');
    expect(await screen.findByText(/Nenhum resultado/)).toBeInTheDocument();
  });

  // #1196: sem termo, o vazio fala dos filtros, não de um termo
  // que quem chegou pelo clique na hashtag nunca digitou.
  it('estado vazio sem termo fala dos filtros (#1196)', async () => {
    searchSectionMock.mockResolvedValue(emptyPage);
    renderSearch('/busca?type=posts&categoryId=7');
    expect(
      await screen.findByText('Nenhum resultado para os filtros selecionados.'),
    ).toBeInTheDocument();
  });

  // #1144: ordenar por data refaz as buscas das seções visíveis
  // com o sort novo, da primeira página. #1160: a escolha é feita
  // na folha de filtros e só vale depois do Aplicar.
  it('ordenar por "Mais recentes" refaz a busca com sort newest (#1144)', async () => {
    mockAllSections();
    renderSearch('/busca?q=react');
    expect(await screen.findByText('React Dev')).toBeInTheDocument();

    const sheet = openFilterSheet();
    fireEvent.click(
      within(sheet).getByRole('button', { name: 'Mais recentes' }),
    );
    // Editar a folha ainda não refaz busca nenhuma.
    expect(
      searchSectionMock.mock.calls.some(([, , , f]) => f.sort === 'newest'),
    ).toBe(false);

    fireEvent.click(within(sheet).getByRole('button', { name: 'Aplicar' }));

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
    // Aplicado, o filtro vira chip removível na linha de filtros.
    expect(
      screen.getByRole('button', { name: 'Remover filtro Mais recentes' }),
    ).toBeInTheDocument();
    const reopened = openFilterSheet();
    expect(
      within(reopened).getByRole('button', { name: 'Mais recentes' }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  // #1144: o chip de categoria filtra as postagens pela categoria
  // escolhida; as outras seções não recebem o filtro como se fosse
  // delas (quem ignora é o servidor, a chamada leva o mesmo objeto).
  // #1160: a categoria é escolhida na folha de filtros.
  it('chip de categoria refaz a busca das postagens com a categoria (#1144)', async () => {
    mockAllSections();
    renderSearch('/busca?q=react&type=posts');
    expect(await screen.findByText('Guia de React')).toBeInTheDocument();

    const sheet = openFilterSheet();
    const group = within(sheet).getByRole('group', {
      name: 'Categoria das postagens',
    });
    fireEvent.click(within(group).getByRole('button', { name: 'Tecnologia' }));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Aplicar' }));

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
  // parâmetros deles na chamada da própria seção. #1160: são
  // switches da folha de filtros, aplicados de uma vez no Aplicar.
  it('interruptores "Somente com foto" e de usuários ativam os filtros (#1144)', async () => {
    mockAllSections();
    renderSearch('/busca?q=react');
    expect(await screen.findByText('React Dev')).toBeInTheDocument();

    const sheet = openFilterSheet();
    fireEvent.click(
      within(sheet).getByRole('switch', { name: 'Somente com foto' }),
    );
    fireEvent.click(
      within(sheet).getByRole('switch', { name: 'Somente com portfólio' }),
    );
    fireEvent.click(
      within(sheet).getByRole('switch', { name: 'Somente quem não sigo' }),
    );
    fireEvent.click(within(sheet).getByRole('button', { name: 'Aplicar' }));

    // O mesmo objeto de filtros vai para todas as seções visíveis;
    // quem separa o que sai em cada chamada é a camada de API
    // (#1197), e o servidor aplica dentro da consulta da seção.
    const applied = {
      ...DEFAULT_SEARCH_FILTERS,
      hasPhoto: true,
      onlyWithPortfolio: true,
      onlyNotFollowing: true,
    };
    await waitFor(() =>
      expect(searchSectionMock).toHaveBeenCalledWith(
        'react',
        'posts',
        0,
        applied,
        expect.any(AbortSignal),
      ),
    );
    expect(searchSectionMock).toHaveBeenCalledWith(
      'react',
      'users',
      0,
      applied,
      expect.any(AbortSignal),
    );
  });

  // #1144: filtro na URL já nasce aplicado (busca compartilhável).
  // #1160: nasce contado no selo do botão Filtros, como chip
  // removível, e marcado dentro da folha.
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
      screen.getByRole('button', { name: 'Filtros 2' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Remover filtro Mais antigos' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: 'Remover filtro Somente com portfólio',
      }),
    ).toBeInTheDocument();
    const sheet = openFilterSheet();
    expect(
      within(sheet).getByRole('button', { name: 'Mais antigos' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      within(sheet).getByRole('switch', { name: 'Somente com portfólio' }),
    ).toHaveAttribute('aria-checked', 'true');
  });

  // #1197: o diálogo separa os filtros por seção, com o nome da
  // seção no grupo, e os gerais à parte: na aba Tudo aparecem os
  // três grupos; na aba de postagens, o grupo de usuários some.
  it('diálogo agrupa os filtros por seção, com os gerais à parte (#1197)', async () => {
    mockAllSections();
    renderSearch('/busca?q=react');
    expect(await screen.findByText('React Dev')).toBeInTheDocument();

    const sheet = openFilterSheet();
    expect(within(sheet).getByText('Gerais')).toBeInTheDocument();
    expect(within(sheet).getByText('Postagens')).toBeInTheDocument();
    expect(within(sheet).getByText('Usuários')).toBeInTheDocument();
    // A ordenação mora nos Gerais: é o grupo da lista de ordenação.
    const sortGroup = within(sheet).getByRole('group', {
      name: 'Ordenar resultados',
    });
    expect(
      within(sortGroup).getByRole('button', { name: 'Relevância' }),
    ).toBeInTheDocument();
  });

  // #1197: na aba de postagens, o grupo de usuários não aparece.
  it('diálogo na aba de postagens não mostra o grupo de usuários (#1197)', async () => {
    mockAllSections();
    renderSearch('/busca?q=react&type=posts');
    expect(await screen.findByText('Guia de React')).toBeInTheDocument();

    const sheet = openFilterSheet();
    expect(within(sheet).getByText('Gerais')).toBeInTheDocument();
    expect(within(sheet).getByText('Postagens')).toBeInTheDocument();
    expect(within(sheet).queryByText('Usuários')).not.toBeInTheDocument();
  });

  // #1197: com filtro de postagem aplicado na aba Tudo, as seções
  // de usuários e portfólios continuam mostrando os resultados
  // delas: filtro de uma seção não esconde as outras.
  it('filtro de postagem na aba Tudo não esconde usuários nem portfólios (#1197)', async () => {
    mockAllSections();
    renderSearch('/busca?q=react&categoryId=7');
    expect(await screen.findByText('React Dev')).toBeInTheDocument();
    expect(screen.getByText('Guia de React')).toBeInTheDocument();
    expect(screen.getByText('Especialista React')).toBeInTheDocument();
  });

  // #1144: a aba de portfólios não oferece filtro de categoria —
  // o modelo atual não guarda categoria de portfólio e a tela não
  // promete o que o servidor não tem. #1160: a conferência é
  // dentro da folha de filtros.
  it('aba de portfólios não oferece categoria nem foto (#1144)', async () => {
    mockAllSections();
    renderSearch('/busca?q=react&type=portfolios');
    expect(await screen.findByText('Especialista React')).toBeInTheDocument();
    const sheet = openFilterSheet();
    expect(
      within(sheet).queryByRole('group', {
        name: 'Categoria das postagens',
      }),
    ).not.toBeInTheDocument();
    expect(
      within(sheet).queryByRole('switch', { name: 'Somente com foto' }),
    ).not.toBeInTheDocument();
    expect(
      within(sheet).queryByRole('switch', {
        name: 'Somente com portfólio',
      }),
    ).not.toBeInTheDocument();
    // A ordenação por data, que o servidor tem, aparece.
    expect(
      within(sheet).getByRole('button', { name: 'Mais recentes' }),
    ).toBeInTheDocument();
  });

  // #1160: a lupa dentro do campo dispara a busca com o termo
  // digitado, como o Enter — não há botão "Buscar" separado.
  it('botão de lupa do campo dispara a busca com o termo digitado (#1160)', async () => {
    mockAllSections();
    renderSearch('/busca');
    const input = screen.getByRole('searchbox', {
      name: 'Buscar usuários, postagens e portfólios',
    });
    fireEvent.change(input, { target: { value: 'react' } });
    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }));

    expect(await screen.findByText('React Dev')).toBeInTheDocument();
    expect(callsFor('users')).toHaveLength(1);
    expect(callsFor('posts')).toHaveLength(1);
    expect(callsFor('portfolios')).toHaveLength(1);
  });

  // #1160: o x dentro do campo limpa o termo digitado e desfaz a
  // busca, voltando para a ajuda de termo mínimo.
  it('botão de limpar do campo apaga o termo e a busca (#1160)', async () => {
    mockAllSections();
    renderSearch('/busca?q=react');
    expect(await screen.findByText('React Dev')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Limpar busca' }));

    expect(
      screen.getByRole('searchbox', {
        name: 'Buscar usuários, postagens e portfólios',
      }),
    ).toHaveValue('');
    expect(
      await screen.findByText('Digite pelo menos 3 letras para buscar.'),
    ).toBeInTheDocument();
  });

  // #1160: as abas sublinhadas trocam o tipo; a seção dos outros
  // tipos sai da tela.
  it('clicar na aba de usuários mostra só a seção de usuários (#1160)', async () => {
    mockAllSections();
    renderSearch('/busca?q=react');
    expect(await screen.findByText('React Dev')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Usuários' }));

    await waitFor(() =>
      expect(screen.getByRole('tab', { name: 'Usuários' })).toHaveAttribute(
        'aria-selected',
        'true',
      ),
    );
    expect(
      screen.getByRole('region', { name: 'Usuários' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Postagens' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Portfólios' }),
    ).not.toBeInTheDocument();
  });

  // #1160: fechar a folha sem aplicar descarta a cópia editada —
  // nenhuma busca sai com o filtro mexido e reabrir mostra o
  // estado aplicado, não a edição.
  it('fechar a folha de filtros sem aplicar descarta a edição (#1160)', async () => {
    mockAllSections();
    renderSearch('/busca?q=react');
    expect(await screen.findByText('React Dev')).toBeInTheDocument();

    const sheet = openFilterSheet();
    fireEvent.click(
      within(sheet).getByRole('button', { name: 'Mais recentes' }),
    );
    fireEvent.click(
      within(sheet).getByRole('button', { name: 'Fechar filtros' }),
    );

    expect(
      screen.queryByRole('dialog', { name: 'Filtros da busca' }),
    ).not.toBeInTheDocument();
    expect(
      searchSectionMock.mock.calls.some(([, , , f]) => f.sort === 'newest'),
    ).toBe(false);

    const reopened = openFilterSheet();
    expect(
      within(reopened).getByRole('button', { name: 'Relevância' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      within(reopened).getByRole('button', { name: 'Mais recentes' }),
    ).toHaveAttribute('aria-pressed', 'false');
  });

  // #1160: "Limpar filtros" zera a cópia dentro da folha; o
  // Aplicar refaz a busca no padrão, sem parâmetro de filtro.
  it('limpar filtros na folha e aplicar volta a busca ao padrão (#1160)', async () => {
    mockAllSections();
    renderSearch('/busca?q=react&type=posts&sort=newest&hasPhoto=true');
    expect(await screen.findByText('Guia de React')).toBeInTheDocument();
    expect(searchSectionMock).toHaveBeenCalledWith(
      'react',
      'posts',
      0,
      { ...DEFAULT_SEARCH_FILTERS, sort: 'newest', hasPhoto: true },
      expect.any(AbortSignal),
    );

    const sheet = openFilterSheet();
    fireEvent.click(
      within(sheet).getByRole('button', { name: 'Limpar filtros' }),
    );
    fireEvent.click(within(sheet).getByRole('button', { name: 'Aplicar' }));

    await waitFor(() =>
      expect(searchSectionMock).toHaveBeenCalledWith(
        'react',
        'posts',
        0,
        DEFAULT_SEARCH_FILTERS,
        expect.any(AbortSignal),
      ),
    );
    expect(
      screen.queryByRole('button', { name: /remover filtro/i }),
    ).not.toBeInTheDocument();
  });

  // #1160: o chip de filtro ativo na linha de filtros remove
  // aquele filtro na hora, sem abrir a folha.
  it('chip de filtro ativo remove o filtro na hora (#1160)', async () => {
    mockAllSections();
    renderSearch('/busca?q=react&sort=newest');
    expect(await screen.findByText('React Dev')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Remover filtro Mais recentes' }),
    );

    await waitFor(() =>
      expect(searchSectionMock).toHaveBeenCalledWith(
        'react',
        'users',
        0,
        DEFAULT_SEARCH_FILTERS,
        expect.any(AbortSignal),
      ),
    );
    expect(
      screen.queryByRole('button', {
        name: 'Remover filtro Mais recentes',
      }),
    ).not.toBeInTheDocument();
  });
});
