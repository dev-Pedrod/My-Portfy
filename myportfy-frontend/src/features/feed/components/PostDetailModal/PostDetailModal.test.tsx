import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from 'styled-components';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders, seedAuth } from '../../../../test/render';
import { queryKeys } from '../../../../shared/api/query-keys';
import { theme } from '../../../../shared/ui/styles/theme';
import { getPostById } from '../../api/posts';
import { PostDetailModal } from '.';

vi.mock('../../api/posts', () => ({
  getPostById: vi.fn(),
  deletePost: vi.fn(),
}));

vi.mock('../../../engagement/api/interactions', () => ({
  getPostReactions: vi.fn(async () => ({ items: [], nextCursor: null })),
  getComments: vi.fn(async () => ({
    items: [
      {
        publicId: 'comment-1',
        postPublicId: 'post-7',
        parentPublicId: null,
        content: 'Comentário no modal',
        author: { publicId: 'user-3', username: 'bia', fullName: 'Bia' },
        depth: 0,
        replyTo: null,
        reactionCount: 0,
        reactedByMe: false,
        createdAt: new Date().toISOString(),
      },
    ],
    nextCursor: null,
  })),
  getReplies: vi.fn(async () => ({ items: [], nextCursor: null })),
  createComment: vi.fn(),
  updateComment: vi.fn(),
  deleteComment: vi.fn(),
}));

const post = {
  publicId: 'post-7',
  title: 'Meu projeto',
  content: 'Conteúdo completo da publicação',
  author: { publicId: 'user-2', username: 'joao', fullName: 'João' },
  categories: [],
  reactionCount: 1,
  reactedByMe: false,
  commentCount: 1,
};

describe('PostDetailModal', () => {
  beforeEach(() => {
    vi.mocked(getPostById).mockResolvedValue(post as never);
    seedAuth({
      user: {
        publicId: 'user-9',
        username: 'leitor',
        fullName: 'Leitor',
      } as never,
      authenticated: true,
      loading: false,
      login: vi.fn(async () => undefined),
      logout: vi.fn(async () => undefined),
      setUser: vi.fn(),
      restore: vi.fn(),
    });
  });

  it('abre com texto completo, reações e comentários, e fecha no botão', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <Routes>
        <Route path="/feed" element={<p>Feed de fundo</p>} />
        <Route path="/post/:id" element={<PostDetailModal />} />
      </Routes>,
      '/post/3fa85f64-5717-4562-b3fc-2c963f66afa6',
    );

    expect(await screen.findByText('Meu projeto')).toBeInTheDocument();
    expect(getPostById).toHaveBeenCalledWith(
      '3fa85f64-5717-4562-b3fc-2c963f66afa6',
    );
    expect(
      screen.getByText('Conteúdo completo da publicação'),
    ).toBeInTheDocument();
    expect(await screen.findByText('Comentário no modal')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Reagir à publicação/ }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Fechar publicação' }));
    expect(await screen.findByText('Feed de fundo')).toBeInTheDocument();
  });

  it('a barra do post aberto traz o título e o Voltar fecha (#1037)', async () => {
    renderWithProviders(
      <Routes>
        <Route path="/feed" element={<p>Feed de fundo</p>} />
        <Route path="/post/:id" element={<PostDetailModal />} />
      </Routes>,
      '/post/3fa85f64-5717-4562-b3fc-2c963f66afa6',
    );

    expect(await screen.findByText('Meu projeto')).toBeInTheDocument();
    expect(screen.getByText('Publicação')).toBeInTheDocument();

    // A barra é o chrome do celular (≤820px) e some no desktop por
    // media query; o jsdom roda a 1024px, então aqui ela está
    // display:none — a busca ignora a visibilidade e o clique vai
    // por fireEvent. Quem prova a visibilidade por breakpoint é a
    // jornada E2E do detalhe (navegador real, viewport de celular).
    fireEvent.click(
      screen.getByRole('button', { name: 'Voltar', hidden: true }),
    );
    expect(await screen.findByText('Feed de fundo')).toBeInTheDocument();
  });

  // Regressão #858: abrir o post a partir de uma lista pintava o load
  // global da marca enquanto o GET do detalhe carregava, mesmo com o
  // post já na tela de origem. O modal abre com o post do estado da
  // navegação (seed) e a busca corre em segundo plano; sem seed, o
  // fallback é o skeleton regional do post, nunca o load global.
  function renderModalWithSeed() {
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    render(
      <QueryClientProvider client={queryClient}>
        <ThemeProvider theme={theme}>
          <MemoryRouter
            initialEntries={[
              { pathname: `/post/${post.publicId}`, state: { post } },
            ]}
          >
            <Routes>
              <Route path="/post/:id" element={<PostDetailModal />} />
            </Routes>
          </MemoryRouter>
        </ThemeProvider>
      </QueryClientProvider>,
    );
    return queryClient;
  }

  it('com o post da lista no estado, pinta na hora sem load global e busca o detalhe em segundo plano (#858)', async () => {
    // A busca do detalhe nunca volta: se o modal dependesse dela,
    // o post não apareceria nunca (era o load global da marca).
    vi.mocked(getPostById).mockReturnValue(new Promise(() => {}));
    renderModalWithSeed();

    expect(await screen.findByText('Meu projeto')).toBeInTheDocument();
    expect(
      screen.getByText('Conteúdo completo da publicação'),
    ).toBeInTheDocument();
    // O load global (logo + barra, aria "Carregando...") não aparece.
    expect(screen.queryByLabelText('Carregando...')).not.toBeInTheDocument();
    // E a busca do detalhe disparou mesmo assim (registra o retorno
    // no servidor e atualiza o post quando volta).
    expect(getPostById).toHaveBeenCalledWith(post.publicId);
  });

  it('com o post no estado, falha da busca em segundo plano não troca a tela pelo erro (#858)', async () => {
    vi.mocked(getPostById).mockRejectedValue(new Error('rede caiu'));
    const queryClient = renderModalWithSeed();

    expect(await screen.findByText('Meu projeto')).toBeInTheDocument();
    // Espera a busca em segundo plano assentar no erro...
    await waitFor(() => {
      expect(
        queryClient.getQueryState(queryKeys.post(post.publicId))?.status,
      ).toBe('error');
    });
    // ...e o post do seed continua pintado, sem mensagem de erro.
    expect(screen.getByText('Meu projeto')).toBeInTheDocument();
    expect(
      screen.queryByText(/Não foi possível carregar essa publicação/),
    ).not.toBeInTheDocument();
  });

  function axiosErrorWithStatus(status: number) {
    return new AxiosError(
      'erro da API',
      'ERR_BAD_REQUEST',
      undefined,
      undefined,
      {
        status,
        statusText: '',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {},
      },
    );
  }

  // Regressão #904: com seed, a ordem de renderização testava o post
  // antes do erro, então a revalidação que voltava 404 (post removido
  // entre a lista e o clique) nunca mostrava a mensagem — o post
  // removido seguia exibido e interativo. O 404 é definitivo e vence
  // o seed.
  it('com o post no estado, revalidação 404 troca a tela pela mensagem de erro (#904)', async () => {
    vi.mocked(getPostById).mockRejectedValue(axiosErrorWithStatus(404));
    renderModalWithSeed();

    expect(
      await screen.findByText(/Não foi possível carregar essa publicação/),
    ).toBeInTheDocument();
    expect(screen.queryByText('Meu projeto')).not.toBeInTheDocument();
  });

  it('com o post no estado, revalidação com sucesso atualiza o post no lugar, sem erro (#904)', async () => {
    vi.mocked(getPostById).mockResolvedValue({
      ...post,
      title: 'Meu projeto atualizado',
    } as never);
    renderModalWithSeed();

    expect(await screen.findByText('Meu projeto')).toBeInTheDocument();
    expect(
      await screen.findByText('Meu projeto atualizado'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Não foi possível carregar essa publicação/),
    ).not.toBeInTheDocument();
  });

  // Erro transitório (5xx) não é prova de remoção: o post do seed
  // continua na tela, sem mensagem de erro (#904).
  it('com o post no estado, revalidação 500 mantém o post e não mostra erro (#904)', async () => {
    vi.mocked(getPostById).mockRejectedValue(axiosErrorWithStatus(500));
    const queryClient = renderModalWithSeed();

    expect(await screen.findByText('Meu projeto')).toBeInTheDocument();
    await waitFor(() => {
      expect(
        queryClient.getQueryState(queryKeys.post(post.publicId))?.status,
      ).toBe('error');
    });
    expect(screen.getByText('Meu projeto')).toBeInTheDocument();
    expect(
      screen.queryByText(/Não foi possível carregar essa publicação/),
    ).not.toBeInTheDocument();
  });

  it('sem estado (link direto), mostra o skeleton do post, nunca o load global (#858)', async () => {
    let resolveDetail: (value: never) => void = () => {};
    vi.mocked(getPostById).mockReturnValue(
      new Promise((resolve) => {
        resolveDetail = resolve;
      }),
    );
    renderWithProviders(
      <Routes>
        <Route path="/feed" element={<p>Feed de fundo</p>} />
        <Route path="/post/:id" element={<PostDetailModal />} />
      </Routes>,
      `/post/${post.publicId}`,
    );

    expect(
      await screen.findByText('Carregando publicações'),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Carregando...')).not.toBeInTheDocument();
    expect(screen.queryByText('Meu projeto')).not.toBeInTheDocument();

    resolveDetail(post as never);
    expect(await screen.findByText('Meu projeto')).toBeInTheDocument();
  });
});
