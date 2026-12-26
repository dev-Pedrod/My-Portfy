import { beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '../../../shared/api/client';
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
        users: { content: [], page: 0, size: 10, hasNext: false },
        posts: { content: [], page: 0, size: 10, hasNext: false },
        portfolios: { content: [], page: 0, size: 10, hasNext: false },
      },
    } as never);
  });

  it('busca um tipo por vez e devolve só a página da seção', async () => {
    const page = await searchSection('react', 'users', 2);

    expect(getMock).toHaveBeenCalledWith('/search', {
      params: { q: 'react', type: 'users', page: 2, size: 10 },
      signal: undefined,
    });
    expect(page).toEqual({ content: [], page: 0, size: 10, hasNext: false });
  });

  // #839: o signal do React Query atravessa até a chamada HTTP —
  // é ele que cancela a requisição em voo quando o termo muda.
  it('repassa o AbortSignal para a chamada HTTP (#839)', async () => {
    const controller = new AbortController();

    await searchSection('react', 'posts', 0, controller.signal);

    expect(getMock).toHaveBeenCalledWith('/search', {
      params: { q: 'react', type: 'posts', page: 0, size: 10 },
      signal: controller.signal,
    });
  });
});
