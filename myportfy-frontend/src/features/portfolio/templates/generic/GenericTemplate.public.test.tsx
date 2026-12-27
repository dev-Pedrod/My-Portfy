import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Route, Routes } from 'react-router-dom';

import { ToastProvider } from '../../../../shared/ui/toast';
import { renderWithProviders } from '../../../../test/render';
import type { Portfolio } from '../../types';
import { GenericTemplate } from '.';
import { useAuthStore } from '../../../auth';
import { usePortfolioDraftStore } from '../../store';
import {
  fullPortfolio,
  mockedGetByUsername,
  mockedGetMine,
  mockedGetMyPosts,
  mockedSave,
  mockedUploadCardImage,
  mockedUploadLogo,
  mockedUploadPhoto,
  portfolio,
  renderEditor,
  renderPublic,
} from './GenericTemplate.test-utils';

vi.mock('../../api/portfolio', () => ({
  getMyPortfolio: vi.fn(),
  getMyPosts: vi.fn(),
  getMyPresets: vi.fn(async () => []),
  createMyPreset: vi.fn(),
  deleteMyPreset: vi.fn(),
  getPortfolioByUsername: vi.fn(),
  registerPortfolioView: vi.fn(async () => undefined),
  saveMyPortfolio: vi.fn(),
  uploadPortfolioCardImage: vi.fn(),
  uploadPortfolioLogo: vi.fn(),
  uploadPortfolioPhoto: vi.fn(),
}));

describe('GenericTemplate (público)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({ user: null, authenticated: false });
  });

  it('card de projeto aplica o ajuste de recorte salvo (#519)', async () => {
    mockedGetByUsername.mockResolvedValue({
      ...portfolio,
      sections: portfolio.sections.map((section) =>
        section.type === 'PROJECTS'
          ? {
              ...section,
              items: section.items.map((item) => ({
                ...item,
                imageUrl: 'https://cdn.example.com/projeto.webp',
                imageFocusX: 0.25,
                imageFocusY: 0.75,
                imageScale: 2,
              })),
            }
          : section,
      ),
    } as Portfolio);

    const { container } = renderPublic();

    const img = await waitFor(() => {
      const found = container.querySelector('#pf-projects img');
      expect(found).not.toBeNull();
      return found as HTMLImageElement;
    });
    expect(img.style.objectPosition).toBe('25% 75%');
    expect(img.style.transform).toBe('scale(2)');
    expect(img.style.transformOrigin).toBe('25% 75%');
  });

  it('post em destaque linka pelo identificador público (#536)', async () => {
    mockedGetByUsername.mockResolvedValue({
      ...portfolio,
      sections: [
        ...portfolio.sections,
        {
          id: 4,
          type: 'POSTS',
          title: 'Publicações',
          text: null,
          visible: true,
          sortOrder: 3,
          items: [
            {
              title: 'Post em destaque',
              subtitle: null,
              description: 'Conteudo do post',
              imageUrl: null,
              linkUrl: null,
              sortOrder: 0,
              postPublicId: 'pub-uuid-7',
              reactionCount: 0,
              commentCount: 0,
            },
          ],
        },
      ],
    } as Portfolio);

    renderPublic();

    const link = await screen.findByRole('link', {
      name: /abrir publicação/i,
    });
    expect(link).toHaveAttribute('href', '/post/pub-uuid-7');
  });

  it('mostra botão de editar para o dono logado', async () => {
    mockedGetByUsername.mockResolvedValue(portfolio);
    useAuthStore.setState({
      user: { username: 'Maria' } as never,
      authenticated: true,
    });

    renderWithProviders(
      <ToastProvider>
        <Routes>
          <Route path="/p/:username" element={<GenericTemplate />} />
        </Routes>
      </ToastProvider>,
      '/p/maria',
    );

    const edit = await screen.findByRole('link', {
      name: /editar portfólio/i,
    });
    expect(edit).toHaveAttribute('href', '/editor');
  });

  it('não mostra botão de editar para outro usuário logado', async () => {
    mockedGetByUsername.mockResolvedValue(portfolio);
    useAuthStore.setState({
      user: { username: 'joao' } as never,
      authenticated: true,
    });

    renderWithProviders(
      <ToastProvider>
        <Routes>
          <Route path="/p/:username" element={<GenericTemplate />} />
        </Routes>
      </ToastProvider>,
      '/p/maria',
    );

    expect(await screen.findByText('Maria Silva')).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /editar portfólio/i }),
    ).not.toBeInTheDocument();
  });

  it('renderiza o portfólio do username em modo leitura', async () => {
    mockedGetByUsername.mockResolvedValue(portfolio);

    renderWithProviders(
      <ToastProvider>
        <Routes>
          <Route path="/p/:username" element={<GenericTemplate />} />
        </Routes>
      </ToastProvider>,
      '/p/maria',
    );

    expect(await screen.findByText('Maria Silva')).toBeInTheDocument();
    expect(mockedGetByUsername).toHaveBeenCalledWith('maria');
    expect(
      screen.queryByRole('button', { name: /^salvar$/i }),
    ).not.toBeInTheDocument();
  });

  it('mostra 404 amigável para username inexistente', async () => {
    mockedGetByUsername.mockRejectedValue({ response: { status: 404 } });

    renderWithProviders(
      <ToastProvider>
        <Routes>
          <Route path="/p/:username" element={<GenericTemplate />} />
        </Routes>
      </ToastProvider>,
      '/p/ninguem',
    );

    expect(
      await screen.findByText(/portfólio não encontrado/i),
    ).toBeInTheDocument();
  });
});

describe('GenericTemplate (publico) - ancoras e cards (#58)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedGetByUsername.mockResolvedValue(fullPortfolio);
  });

  it('ancoras do topo e botoes do hero rolam as secoes', async () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;

    const { container } = renderPublic();
    await screen.findByText('Maria Silva');

    expect(container.querySelector('#pf-projects')).not.toBeNull();
    expect(container.querySelector('#pf-about')).not.toBeNull();
    expect(container.querySelector('#pf-contact')).not.toBeNull();

    const workLink = screen.getByRole('link', { name: 'Ver meu trabalho' });
    expect(workLink).toHaveAttribute('href', '#pf-projects');
    await userEvent.click(workLink);
    expect(scrollIntoView).toHaveBeenCalledWith(
      expect.objectContaining({ behavior: 'smooth' }),
    );

    expect(screen.getByRole('link', { name: 'Projetos' })).toHaveAttribute(
      'href',
      '#pf-projects',
    );
    expect(screen.getByRole('link', { name: 'Sobre' })).toHaveAttribute(
      'href',
      '#pf-about',
    );
    expect(screen.getByRole('link', { name: 'Contato' })).toHaveAttribute(
      'href',
      '#pf-contact',
    );
    expect(screen.getByRole('link', { name: 'Falar comigo' })).toHaveAttribute(
      'href',
      '#pf-contact',
    );
    expect(screen.getByRole('link', { name: 'Contrate-me' })).toHaveAttribute(
      'href',
      '#pf-contact',
    );
  });

  it('card com link valido e clicavel; sem link ou invalido, nao', async () => {
    const { container } = renderPublic();
    await screen.findByText('Maria Silva');

    const cardLink = screen.getByRole('link', {
      name: /ver projeto projeto x/i,
    });
    expect(cardLink).toHaveAttribute('href', 'https://exemplo.com/projeto-x');
    expect(cardLink).toHaveAttribute('target', '_blank');
    expect(cardLink).toHaveAttribute('rel', 'noopener noreferrer');

    expect(screen.getByText('Projeto sem link')).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /projeto sem link/i }),
    ).not.toBeInTheDocument();

    expect(screen.getByText('Projeto link inválido')).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /projeto link inválido/i }),
    ).not.toBeInTheDocument();
    expect(container.innerHTML).not.toContain('javascript:');
  });

  it('foto com esquema invalido cai na ilustracao padrao', async () => {
    mockedGetByUsername.mockResolvedValue({
      ...fullPortfolio,
      photoUrl: 'javascript:alert(1)',
    });
    const { container } = renderPublic();
    await screen.findByText('Maria Silva');

    expect(screen.getByAltText('Ilustração do portfólio')).toBeInTheDocument();
    expect(container.innerHTML).not.toContain('javascript:');
  });
});

describe('GenericTemplate — selo "Feito com MyPortfy" (#916)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({ user: null, authenticated: false });
  });

  it('mostra o selo na página pública, como link para a página inicial', async () => {
    mockedGetByUsername.mockResolvedValue(portfolio);

    renderPublic();

    const badge = await screen.findByRole('link', {
      name: /feito com myportfy/i,
    });
    expect(badge).toHaveAttribute('href', '/');
    expect(badge).toHaveTextContent('Feito com MyPortfy');
  });

  it('não mostra o selo no editor', async () => {
    mockedGetMine.mockResolvedValue(portfolio);
    mockedGetMyPosts.mockResolvedValue([]);

    renderEditor();

    expect(await screen.findByText('Maria Silva')).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /feito com myportfy/i }),
    ).not.toBeInTheDocument();
  });

  it('selo acompanha o tom do template: claro no claro, escuro no escuro', async () => {
    mockedGetByUsername.mockResolvedValue(portfolio);

    const { unmount } = renderPublic();

    const lightBadge = await screen.findByRole('link', {
      name: /feito com myportfy/i,
    });
    expect(lightBadge).toHaveAttribute('href', '/');
    expect(lightBadge.closest('[data-tone]')).toHaveAttribute(
      'data-tone',
      'light',
    );
    unmount();

    mockedGetByUsername.mockResolvedValue({
      ...portfolio,
      backgroundColor: '#101522',
      textColor: '#D8DEE9',
      headingColor: '#FFFFFF',
    } as Portfolio);

    renderPublic();

    const darkBadge = await screen.findByRole('link', {
      name: /feito com myportfy/i,
    });
    expect(darkBadge).toHaveAttribute('href', '/');
    expect(darkBadge.closest('[data-tone]')).toHaveAttribute(
      'data-tone',
      'dark',
    );
  });
});
