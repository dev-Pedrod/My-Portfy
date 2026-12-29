import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../../test/render';
import { getFavorites } from '../../api/favorites';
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
