import { beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '../../../shared/api/client';
import type { SearchFilters } from '../types/search';
import { searchSection } from './search';

vi.mock('../../../shared/api/client', () => ({
  api: { get: vi.fn() },
}));

const getMock = vi.mocked(api.get);

describe('searchSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getMock.mockResolvedValue({
      data: {
        query: 'react',
        users: { content: [], page: 0, size: 5, hasNext: false },
        posts: { content: [], page: 0, size: 5, hasNext: false },
        portfolios: { content: [], page: 0, size: 5, hasNext: false },
      },
    } as never);
  });

  it('busca um tipo por vez e devolve só a página da seção', async () => {
    const page = await searchSection('react', 'users', 2);

    expect(getMock).toHaveBeenCalledWith('/search', {
      params: { q: 'react', type: 'users', page: 2, size: 5 },
      signal: undefined,
    });
    expect(page).toEqual({ content: [], page: 0, size: 5, hasNext: false });
  });

  // #839: o signal do React Query atravessa até a chamada HTTP —
  // é ele que cancela a requisição em voo quando o termo muda.
  it('repassa o AbortSignal para a chamada HTTP (#839)', async () => {
    const controller = new AbortController();

    await searchSection('react', 'posts', 0, undefined, controller.signal);

    expect(getMock).toHaveBeenCalledWith('/search', {
      params: { q: 'react', type: 'posts', page: 0, size: 5 },
      signal: controller.signal,
    });
  });

  // #1144: sem filtro ativo, nenhum parâmetro a mais sai — a
  // chamada é a mesma de antes da feature.
  it('filtros no padrão não adicionam parâmetro (#1144)', async () => {
    await searchSection('react', 'posts', 0, {
      sort: 'relevance',
      categoryId: null,
      hasPhoto: false,
      onlyWithPortfolio: false,
      onlyNotFollowing: false,
    });

    expect(getMock).toHaveBeenCalledWith('/search', {
      params: { q: 'react', type: 'posts', page: 0, size: 5 },
      signal: undefined,
    });
  });

  // #1144 + #1197: cada filtro ativo vira parâmetro só na chamada
  // da sua seção; a ordenação (geral) vai nas três.
  it('nas postagens saem os filtros de postagem e o geral, sem os de usuários (#1197)', async () => {
    const filters: SearchFilters = {
      sort: 'oldest',
      categoryId: 42,
      hasPhoto: true,
      onlyWithPortfolio: true,
      onlyNotFollowing: true,
    };

    await searchSection('react', 'posts', 1, filters);

    expect(getMock).toHaveBeenCalledWith('/search', {
      params: {
        q: 'react',
        type: 'posts',
        page: 1,
        size: 5,
        sort: 'oldest',
        categoryId: 42,
        hasPhoto: 'true',
      },
      signal: undefined,
    });
  });

  it('nas usuários saem os filtros de usuários e o geral, sem os de postagem (#1197)', async () => {
    const filters: SearchFilters = {
      sort: 'newest',
      categoryId: 42,
      hasPhoto: true,
      onlyWithPortfolio: true,
      onlyNotFollowing: true,
    };

    await searchSection('react', 'users', 0, filters);

    expect(getMock).toHaveBeenCalledWith('/search', {
      params: {
        q: 'react',
        type: 'users',
        page: 0,
        size: 5,
        sort: 'newest',
        onlyWithPortfolio: 'true',
        onlyNotFollowing: 'true',
      },
      signal: undefined,
    });
  });

  it('nos portfólios só sai o filtro geral (#1197)', async () => {
    const filters: SearchFilters = {
      sort: 'newest',
      categoryId: 42,
      hasPhoto: true,
      onlyWithPortfolio: true,
      onlyNotFollowing: true,
    };

    await searchSection('react', 'portfolios', 0, filters);

    expect(getMock).toHaveBeenCalledWith('/search', {
      params: {
        q: 'react',
        type: 'portfolios',
        page: 0,
        size: 5,
        sort: 'newest',
      },
      signal: undefined,
    });
  });
});
