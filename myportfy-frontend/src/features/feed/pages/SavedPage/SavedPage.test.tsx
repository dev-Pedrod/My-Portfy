import { act, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import wishlistArt from '../../../../assets/images/wishlist.svg';
import wishlistArtDark from '../../../../assets/images/wishlist-dark.svg';
import { ThemeModeProvider } from '../../../../shared/ui/styles/theme-mode';
import { renderWithProviders } from '../../../../test/render';
import { getFavorites } from '../../api/favorites';
import type { Post } from '../../types/post';
import { SavedPage } from '.';

vi.mock('../../../../routes/layout/Navbar', () => ({
  Navbar: ({
    toggle,
    isOpen,
    showSidebar,
  }: {
    toggle?: () => void;
    isOpen?: boolean;
    showSidebar?: () => void;
  }) => (
    <nav aria-label="Navegação principal">
      <button type="button" onClick={showSidebar}>
        Abrir menu
      </button>
      <button type="button" onClick={toggle}>
        Perfil
      </button>
      <span data-testid="dropdown" data-open={String(Boolean(isOpen))} />
    </nav>
  ),
}));

vi.mock('../../../../routes/layout/Sidebar', () => ({
  Sidebar: ({ isOpen, toggle }: { isOpen: boolean; toggle: () => void }) => (
    <div data-testid="sidebar" data-open={String(isOpen)}>
      <button type="button" onClick={toggle}>
        Fechar menu
      </button>
    </div>
  ),
}));

vi.mock('../../api/favorites', () => ({
  getFavorites: vi.fn(),
}));

describe('SavedPage', () => {
  // Regressão da #438 (auditoria #734): a Navbar renderizava dentro
  // do contêiner estreito da página e saía espremida/cortada; ela é
  // irmã do <main> da página, nunca filha dele.
  it('navbar fora do main da página', async () => {
    vi.mocked(getFavorites).mockResolvedValue({
      items: [],
      nextCursor: null,
    } as never);
    const { container } = renderWithProviders(<SavedPage />);
    expect(await screen.findByRole('heading', { name: 'Salvos' })).toBeTruthy();
    const nav = screen.getByRole('navigation', {
      name: 'Navegação principal',
    });
    const main = container.querySelector('main');
    expect(main).toBeTruthy();
    expect(main?.contains(nav)).toBe(false);
  });

  // Regressão da #1077: a página liga o drawer da casca; sem o showSidebar e a Sidebar
  // montada, o "Abrir menu" do celular era um botão morto aqui.
  it('abrir menu da navbar abre o drawer e o fechar do drawer fecha', async () => {
    vi.mocked(getFavorites).mockResolvedValue({
      items: [],
      nextCursor: null,
    } as never);
    renderWithProviders(<SavedPage />);
    expect(await screen.findByRole('heading', { name: 'Salvos' })).toBeTruthy();
    const sidebar = screen.getByTestId('sidebar');
    expect(sidebar.getAttribute('data-open')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menu' }));
    expect(sidebar.getAttribute('data-open')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Fechar menu' }));
    expect(sidebar.getAttribute('data-open')).toBe('false');
  });

  // #1063: o carregamento dos Salvos usava só o texto
  // "Carregando salvos...", diferente do feed. Agora segura o
  // lugar com o PostSkeleton (3 itens), o mesmo do feed, e o
  // texto antigo não aparece; quando a busca volta, o skeleton
  // sai e o conteúdo entra.
  it('carregando mostra 3 esqueletos de post e não o texto antigo (#1063)', async () => {
    let resolveFavorites!: (value: unknown) => void;
    vi.mocked(getFavorites).mockReturnValue(
      new Promise((resolve) => {
        resolveFavorites = resolve;
      }) as never,
    );
    renderWithProviders(<SavedPage />);
    expect(await screen.findByRole('heading', { name: 'Salvos' })).toBeTruthy();
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Carregando publicações');
    // Os 3 quadros do PostSkeleton são os filhos aria-hidden da
    // raiz do skeleton (mesma leitura do Skeleton.test).
    expect(
      status.parentElement?.querySelectorAll(':scope > [aria-hidden="true"]'),
    ).toHaveLength(3);
    expect(screen.queryByText('Carregando salvos...')).toBeNull();

    await act(async () => {
      resolveFavorites({ items: [], nextCursor: null });
    });
    expect(await screen.findByText(/nenhum post salvo ainda/i)).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });

  // #1063 (emenda): título e subtítulo da página centralizados,
  // pedido do João ao aprovar o print do skeleton.
  it('título e subtítulo centralizados (#1063)', async () => {
    vi.mocked(getFavorites).mockResolvedValue({
      items: [],
      nextCursor: null,
    } as never);
    renderWithProviders(<SavedPage />);
    const heading = await screen.findByRole('heading', { name: 'Salvos' });
    expect(getComputedStyle(heading).textAlign).toBe('center');
    const subtitle = screen.getByText(/posts que você salvou para ler depois/i);
    expect(getComputedStyle(subtitle).textAlign).toBe('center');
  });

  // #1084: o estado vazio ganha a ilustração "Wishlist" do tema,
  // o texto de sempre e o link sublinhado "Explorar o feed".
  it('vazio mostra ilustração do tema claro, texto e link para o feed (#1084)', async () => {
    vi.mocked(getFavorites).mockResolvedValue({
      items: [],
      nextCursor: null,
    } as never);
    const { container } = renderWithProviders(<SavedPage />);
    expect(
      await screen.findByText(/nenhum post salvo ainda/i),
    ).toBeInTheDocument();
    const illustration = container.querySelector('img');
    expect(illustration?.getAttribute('src')).toBe(wishlistArt);
    const link = screen.getByRole('link', { name: 'Explorar o feed' });
    expect(link.getAttribute('href')).toBe('/feed');
  });

  // #1084: no tema escuro, a ilustração é a variante dark do par.
  it('vazio no tema escuro usa a ilustração dark (#1084)', async () => {
    window.localStorage.setItem('myportfy:theme-mode', 'dark');
    try {
      vi.mocked(getFavorites).mockResolvedValue({
        items: [],
        nextCursor: null,
      } as never);
      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });
      const { container } = render(
        <QueryClientProvider client={queryClient}>
          <ThemeModeProvider>
            <MemoryRouter>
              <SavedPage />
            </MemoryRouter>
          </ThemeModeProvider>
        </QueryClientProvider>,
      );
      expect(
        await screen.findByText(/nenhum post salvo ainda/i),
      ).toBeInTheDocument();
      expect(container.querySelector('img')?.getAttribute('src')).toBe(
        wishlistArtDark,
      );
    } finally {
      window.localStorage.removeItem('myportfy:theme-mode');
    }
  });

  // #1084: com post salvo, o estado vazio (ilustração e link)
  // não aparece; a lista é quem ocupa a página.
  it('com post salvo não mostra o estado vazio (#1084)', async () => {
    const post: Post = {
      publicId: 'post-1',
      title: 'Meu projeto em React',
      content: 'Lancei um projeto novo com React e TypeScript.',
      author: {
        publicId: 'user-2',
        username: 'joao',
        fullName: 'João',
      } as Post['author'],
      categories: [],
    };
    vi.mocked(getFavorites).mockResolvedValue({
      items: [post],
      nextCursor: null,
    } as never);
    const { container } = renderWithProviders(<SavedPage />);
    expect(await screen.findByText('Meu projeto em React')).toBeInTheDocument();
    expect(screen.queryByText(/nenhum post salvo ainda/i)).toBeNull();
    expect(screen.queryByRole('link', { name: 'Explorar o feed' })).toBeNull();
    const sources = Array.from(container.querySelectorAll('img')).map((img) =>
      img.getAttribute('src'),
    );
    expect(sources).not.toContain(wishlistArt);
    expect(sources).not.toContain(wishlistArtDark);
  });

  // Regressão da #1077: a página também não ligava o menu do
  // perfil (toggle/isOpen); sem eles, clicar no avatar não abria
  // o menu em Salvos (nem no desktop), descoberto ao vivo.
  it('clicar no perfil abre e fecha o menu do perfil', async () => {
    vi.mocked(getFavorites).mockResolvedValue({
      items: [],
      nextCursor: null,
    } as never);
    renderWithProviders(<SavedPage />);
    expect(await screen.findByRole('heading', { name: 'Salvos' })).toBeTruthy();
    const dropdown = screen.getByTestId('dropdown');
    expect(dropdown.getAttribute('data-open')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'Perfil' }));
    expect(dropdown.getAttribute('data-open')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Perfil' }));
    expect(dropdown.getAttribute('data-open')).toBe('false');
  });
});
