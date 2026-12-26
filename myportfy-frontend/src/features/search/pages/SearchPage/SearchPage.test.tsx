import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

import { renderWithProviders, seedAuth } from '../../../../test/render';
import type { AuthState } from '../../../auth/store';
import { searchSection } from '../../api/search';
import type {
  PortfolioResult,
  PostResult,
  SearchPage as SearchPageData,
  SearchSectionType,
  UserResult,
} from '../../types/search';
import { SearchPage } from '.';

vi.mock('../../api/search', () => ({ searchSection: vi.fn() }));
vi.mock('../../../../routes/layout/Navbar', () => ({ Navbar: () => null }));
vi.mock('../../../../routes/layout/Sidebar', () => ({ Sidebar: () => null }));

type SectionResult =
  | SearchPageData<UserResult>
  | SearchPageData<PostResult>
  | SearchPageData<PortfolioResult>;

const searchSectionMock = searchSection as unknown as Mock<
  (
    q: string,
    type: SearchSectionType,
    page: number,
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
  return { content, page, size: 10, hasNext };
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

const postResult: PostResult = {
  publicId: 'post-4',
  title: 'Guia de React',
  authorUsername: 'maria',
  categories: ['Tecnologia'],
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
      <SearchPage />
    </>,
    path,
  );
}

function callsFor(type: SearchSectionType) {
  return searchSectionMock.mock.calls.filter(([, called]) => called === type);
}

describe('SearchPage', () => {
  beforeEach(() => vi.clearAllMocks());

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
      expect.any(AbortSignal),
    );
    expect(searchSectionMock).toHaveBeenCalledWith(
      'react',
      'posts',
      0,
      expect.any(AbortSignal),
    );
    expect(searchSectionMock).toHaveBeenCalledWith(
      'react',
      'portfolios',
      0,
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
    expect(
      screen.getByRole('link', { name: 'Abrir publicação Guia de React' }),
    ).toHaveAttribute('href', '/post/post-4');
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
    expect(
      screen.getByRole('link', { name: 'Abrir publicação Guia de React' }),
    ).toBeInTheDocument();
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
    expect(
      screen.getByRole('link', { name: 'Abrir publicação Guia de React' }),
    ).toBeInTheDocument();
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

  it('postagem sem título gera link abrindo a publicação', async () => {
    searchSectionMock.mockImplementation(async (_q, type) => {
      if (type === 'posts') {
        return pageWith([
          {
            publicId: 'post-7',
            title: '',
            content: 'carro',
            authorUsername: 'maria',
            authorFullName: 'Maria',
            categories: ['Geral'],
            reactionCount: 1,
            commentCount: 0,
          },
        ]);
      }
      return emptyPage;
    });
    renderSearch('/busca?q=carro&type=posts');
    expect(
      await screen.findByRole('link', { name: 'Abrir publicação carro' }),
    ).toHaveAttribute('href', '/post/post-7');
    expect(screen.getByRole('link', { name: 'Maria' })).toHaveAttribute(
      'href',
      '/u/maria',
    );
    // Sem foto da publicação: só o avatar do autor aparece como imagem.
    expect(document.querySelectorAll('img')).toHaveLength(1);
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
});
