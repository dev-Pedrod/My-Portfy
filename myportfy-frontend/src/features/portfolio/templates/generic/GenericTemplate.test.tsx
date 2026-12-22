import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '../../../../shared/ui/toast';
import {
  getMyPortfolio,
  getMyPosts,
  getPortfolioByUsername,
  saveMyPortfolio,
  uploadPortfolioCardImage,
  uploadPortfolioLogo,
  uploadPortfolioPhoto,
} from '../../api/portfolio';
import type { Portfolio } from '../../types';
import { useAuthStore } from '../../../auth';
import { usePortfolioDraftStore } from '../../store';
import { renderWithProviders } from '../../../../test/render';
import { GenericTemplate } from '.';

vi.mock('../../api/portfolio', () => ({
  getMyPortfolio: vi.fn(),
  getMyPosts: vi.fn(),
  getMyPresets: vi.fn(async () => []),
  createMyPreset: vi.fn(),
  deleteMyPreset: vi.fn(),
  getPortfolioByUsername: vi.fn(),
  saveMyPortfolio: vi.fn(),
  uploadPortfolioCardImage: vi.fn(),
  uploadPortfolioLogo: vi.fn(),
  uploadPortfolioPhoto: vi.fn(),
}));

const mockedGetMine = vi.mocked(getMyPortfolio);
const mockedGetMyPosts = vi.mocked(getMyPosts);
const mockedGetByUsername = vi.mocked(getPortfolioByUsername);
const mockedSave = vi.mocked(saveMyPortfolio);
const mockedUploadPhoto = vi.mocked(uploadPortfolioPhoto);
const mockedUploadLogo = vi.mocked(uploadPortfolioLogo);
const mockedUploadCardImage = vi.mocked(uploadPortfolioCardImage);

const portfolio: Portfolio = {
  id: 1,
  username: 'maria',
  displayName: 'Maria Silva',
  headline: 'Olá, eu sou a Maria — crio sites criativos.',
  bio: 'Bio da Maria.',
  photoUrl: null,
  accentColor: '#5CEBAE',
  headingFont: 'Montserrat',
  bodyFont: 'Open Sans',
  sections: [
    {
      id: 1,
      type: 'HERO',
      title: 'Início',
      text: 'Oi!',
      visible: true,
      sortOrder: 0,
      items: [],
    },
    {
      id: 2,
      type: 'PROJECTS',
      title: 'Projetos em destaque',
      text: null,
      visible: true,
      sortOrder: 1,
      items: [
        {
          title: 'Projeto X',
          subtitle: null,
          description: 'Descrição X',
          imageUrl: null,
          linkUrl: null,
          sortOrder: 0,
        },
      ],
    },
    {
      id: 3,
      type: 'CUSTOM',
      title: 'Seção oculta',
      text: 'Não aparece',
      visible: false,
      sortOrder: 2,
      items: [],
    },
  ],
};

describe('GenericTemplate (editor)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedGetMine.mockResolvedValue(portfolio);
    mockedSave.mockImplementation(async (data) => data);
    mockedGetMyPosts.mockResolvedValue([
      {
        id: 7,
        title: 'Meu post destaque',
        description: 'Resumo',
        content: 'Texto',
        imageURL: null,
        reactionCount: 3,
        commentCount: 2,
      },
    ]);
  });

  it(
    'carrega o portfólio da API e salva alterações de verdade',
    { timeout: 20000 },
    async () => {
      renderWithProviders(
        <ToastProvider>
          <GenericTemplate editable />
        </ToastProvider>,
        '/editor',
      );

      expect(await screen.findByText('Maria Silva')).toBeInTheDocument();
      // Marca uma vez só no header: logo sem o nome escrito ao lado.
      const brand = screen.getByRole('link', {
        name: 'Voltar para o MyPortfy',
      });
      expect(brand.querySelector('img')).not.toBeNull();
      expect(brand).not.toHaveTextContent('MyPortfy');
      expect(screen.getByText('Projeto X')).toBeInTheDocument();
      // Oculta no canvas (só aparece na lista de seções do editor).
      expect(screen.queryByText('Não aparece')).not.toBeInTheDocument();
      expect(screen.getByText('Salvo')).toBeInTheDocument();

      const nameField = screen.getByDisplayValue('Maria Silva');
      fireEvent.change(nameField, { target: { value: 'Maria Dev' } });
      expect(screen.getByText('Alterações pendentes')).toBeInTheDocument();

      fireEvent.click(screen.getAllByRole('button', { name: /^salvar$/i })[0]);

      await waitFor(() => expect(mockedSave).toHaveBeenCalledTimes(1));
      expect(mockedSave.mock.calls[0][0].displayName).toBe('Maria Dev');
      expect(await screen.findByText('Salvo')).toBeInTheDocument();
    },
  );

  it(
    'seção de publicações: adiciona, escolhe post e salva',
    { timeout: 20000 },
    async () => {
      const user = userEvent.setup();
      renderWithProviders(
        <ToastProvider>
          <GenericTemplate editable />
        </ToastProvider>,
        '/editor',
      );
      expect(await screen.findByText('Maria Silva')).toBeInTheDocument();
      await user.click(
        screen.getByRole('button', { name: /adicionar publicações/i }),
      );
      const option = await screen.findByRole('button', {
        name: /meu post destaque/i,
      });
      await user.click(option);
      expect(
        await screen.findByText(
          '1/6 publicações escolhidas. Arraste os cards para reordenar.',
        ),
      ).toBeInTheDocument();
      // Post escolhido sem foto: o card de Publicações é só texto (#137).
      const postCard = screen
        .getByRole('heading', { name: 'Meu post destaque' })
        .closest('article, a, div');
      expect(postCard?.querySelector('img')).toBeNull();
      fireEvent.click(screen.getAllByRole('button', { name: /^salvar$/i })[0]);
      await waitFor(() => expect(mockedSave).toHaveBeenCalled());
      const saved = mockedSave.mock.calls.at(-1)![0];
      const posts = saved.sections.find((section) => section.type === 'POSTS');
      expect(posts?.items[0].postId).toBe(7);
    },
  );

  it(
    'contatos: adiciona link social com seletor de ícone e salva normalizado',
    { timeout: 20000 },
    async () => {
      const withContact: Portfolio = {
        ...portfolio,
        sections: [
          ...portfolio.sections,
          {
            id: 9,
            type: 'CONTACT',
            title: 'Vamos conversar?',
            text: 'Me chama!',
            visible: true,
            sortOrder: 3,
            socialDisplay: 'icon-text',
            items: [
              {
                title: 'GitHub',
                subtitle: null,
                description: null,
                imageUrl: null,
                linkUrl: 'https://github.com/maria',
                sortOrder: 0,
                icon: 'github',
              },
            ],
          },
        ],
      };
      mockedGetMine.mockResolvedValue(withContact);
      renderWithProviders(
        <ToastProvider>
          <GenericTemplate editable />
        </ToastProvider>,
        '/editor',
      );
      await screen.findByText('Maria Silva');
      expect(screen.getByLabelText('GitHub')).toBeInTheDocument();

      fireEvent.click(
        screen.getByRole('button', { name: /adicionar link social/i }),
      );
      const search = await screen.findByLabelText('Buscar rede social');
      fireEvent.change(search, { target: { value: 'whats' } });
      fireEvent.click(screen.getByRole('button', { name: /whatsapp/i }));
      fireEvent.change(screen.getByLabelText(/url do link 2/i), {
        target: { value: '+55 11 99999-9999' },
      });

      fireEvent.click(screen.getAllByRole('button', { name: /^salvar$/i })[0]);
      await waitFor(() => expect(mockedSave).toHaveBeenCalledTimes(1));
      const saved = mockedSave.mock.calls[0][0];
      const contact = saved.sections.find(
        (section) => section.type === 'CONTACT',
      );
      expect(contact?.socialDisplay).toBe('icon-text');
      expect(contact?.items).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            icon: 'github',
            linkUrl: 'https://github.com/maria',
          }),
          expect.objectContaining({
            icon: 'whatsapp',
            linkUrl: 'https://wa.me/5511999999999',
          }),
        ]),
      );
    },
  );

  it(
    'itens compactos: x remove, lápis edita e estilo persiste',
    { timeout: 20000 },
    async () => {
      const withSkills: Portfolio = {
        ...portfolio,
        sections: [
          ...portfolio.sections,
          {
            id: 4,
            type: 'SKILLS',
            title: 'Habilidades',
            text: null,
            visible: true,
            sortOrder: 3,
            items: [
              {
                title: 'React',
                subtitle: null,
                description: null,
                imageUrl: null,
                linkUrl: null,
                sortOrder: 0,
              },
              {
                title: 'TypeScript',
                subtitle: null,
                description: null,
                imageUrl: null,
                linkUrl: null,
                sortOrder: 1,
              },
            ],
          },
        ],
      };
      mockedGetMine.mockResolvedValue(withSkills);
      renderWithProviders(
        <ToastProvider>
          <GenericTemplate editable />
        </ToastProvider>,
        '/editor',
      );
      expect(await screen.findByText('React')).toBeInTheDocument();
      // Sem lista de formulários: campo de título só abre pelo lápis.
      expect(
        screen.queryByLabelText('Título do item 1'),
      ).not.toBeInTheDocument();

      fireEvent.click(
        screen.getByRole('button', { name: 'Editar item React' }),
      );
      const titleField = screen.getByLabelText('Título do item 1');
      fireEvent.change(titleField, { target: { value: 'React 19' } });
      fireEvent.click(screen.getByRole('button', { name: /concluir/i }));

      fireEvent.click(
        screen.getByRole('button', { name: 'Remover item TypeScript' }),
      );
      expect(screen.queryByText('TypeScript')).not.toBeInTheDocument();

      const layout = screen
        .getAllByLabelText('Formato de exibição dos itens')
        .at(-1)!;
      fireEvent.change(layout, { target: { value: 'cards' } });

      fireEvent.click(screen.getAllByRole('button', { name: /^salvar$/i })[0]);
      await waitFor(() => expect(mockedSave).toHaveBeenCalledTimes(1));
      const saved = mockedSave.mock.calls[0][0];
      const skills = saved.sections.find(
        (section) => section.type === 'SKILLS',
      )!;
      expect(skills.items.map((item) => item.title)).toEqual(['React 19']);
      expect(skills.itemLayout).toBe('cards');
    },
  );

  it(
    'biblioteca: adiciona seção pronta, duplica e desfaz/refaz',
    { timeout: 20000 },
    async () => {
      const user = userEvent.setup();
      renderWithProviders(
        <ToastProvider>
          <GenericTemplate editable />
        </ToastProvider>,
        '/editor',
      );
      expect(await screen.findByText('Maria Silva')).toBeInTheDocument();

      // Abre a biblioteca (carregada sob demanda) e adiciona depoimentos.
      await user.click(screen.getByRole('tab', { name: /biblioteca/i }));
      await user.click(
        await screen.findByRole(
          'button',
          { name: 'Adicionar seção Depoimentos' },
          { timeout: 10000 },
        ),
      );
      expect(
        await screen.findByRole('heading', {
          name: 'O que dizem sobre meu trabalho',
        }),
      ).toBeInTheDocument();
      expect(screen.getByText('Alterações pendentes')).toBeInTheDocument();

      // Desfazer remove a seção adicionada; refazer traz de volta.
      await user.click(screen.getByRole('button', { name: 'Desfazer' }));
      expect(
        screen.queryByRole('heading', {
          name: 'O que dizem sobre meu trabalho',
        }),
      ).not.toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Refazer' }));
      expect(
        await screen.findByRole('heading', {
          name: 'O que dizem sobre meu trabalho',
        }),
      ).toBeInTheDocument();

      // Volta para a lista, duplica a seção de projetos e salva: as duas
      // cópias vão no payload, a nova sem id.
      await user.click(screen.getByRole('tab', { name: 'Seções' }));
      await user.click(
        screen.getAllByRole('button', { name: 'Duplicar seção Projetos' })[0],
      );
      fireEvent.click(screen.getAllByRole('button', { name: /^salvar$/i })[0]);
      await waitFor(() => expect(mockedSave).toHaveBeenCalledTimes(1));
      const savedSections = mockedSave.mock.calls[0][0].sections;
      const projects = savedSections.filter(
        (section) => section.type === 'PROJECTS',
      );
      expect(projects).toHaveLength(3);
      expect(projects.some((section) => section.id === null)).toBe(true);
      expect(
        savedSections.some(
          (section) => section.title === 'O que dizem sobre meu trabalho',
        ),
      ).toBe(true);
    },
  );
});

describe('GenericTemplate (público)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({ user: null, authenticated: false });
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
          <Route path="/:username" element={<GenericTemplate />} />
        </Routes>
      </ToastProvider>,
      '/maria',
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
          <Route path="/:username" element={<GenericTemplate />} />
        </Routes>
      </ToastProvider>,
      '/maria',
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
          <Route path="/:username" element={<GenericTemplate />} />
        </Routes>
      </ToastProvider>,
      '/maria',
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
          <Route path="/:username" element={<GenericTemplate />} />
        </Routes>
      </ToastProvider>,
      '/ninguem',
    );

    expect(
      await screen.findByText(/portfólio não encontrado/i),
    ).toBeInTheDocument();
  });
});

const fullPortfolio: Portfolio = {
  ...portfolio,
  sections: [
    portfolio.sections[0],
    {
      id: 4,
      type: 'ABOUT',
      title: 'Sobre mim',
      text: 'Texto sobre a Maria.',
      visible: true,
      sortOrder: 1,
      items: [],
    },
    {
      id: 2,
      type: 'PROJECTS',
      title: 'Projetos em destaque',
      text: null,
      visible: true,
      sortOrder: 2,
      items: [
        {
          title: 'Projeto X',
          subtitle: null,
          description: 'Descrição X',
          imageUrl: null,
          linkUrl: 'https://exemplo.com/projeto-x',
          sortOrder: 0,
        },
        {
          title: 'Projeto sem link',
          subtitle: null,
          description: 'Descrição sem link',
          imageUrl: null,
          linkUrl: null,
          sortOrder: 1,
        },
        {
          title: 'Projeto link inválido',
          subtitle: null,
          description: 'Descrição inválida',
          imageUrl: null,
          linkUrl: 'javascript:alert(1)',
          sortOrder: 2,
        },
      ],
    },
    {
      id: 5,
      type: 'CONTACT',
      title: 'Vamos conversar?',
      text: 'Me chama para um projeto.',
      visible: true,
      sortOrder: 3,
      items: [],
    },
  ],
};

function renderEditor() {
  return renderWithProviders(
    <ToastProvider>
      <GenericTemplate editable />
    </ToastProvider>,
    '/editor',
  );
}

function renderPublic() {
  return renderWithProviders(
    <ToastProvider>
      <Routes>
        <Route path="/:username" element={<GenericTemplate />} />
      </Routes>
    </ToastProvider>,
    '/maria',
  );
}

describe('GenericTemplate (editor) - validacao (#53/#57)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedGetMine.mockResolvedValue(fullPortfolio);
    mockedSave.mockImplementation(async (data) => data);
  });

  it('exige nome exibido e foto http/https, sem salvar invalido', async () => {
    mockedGetMine.mockResolvedValue(portfolio);
    renderEditor();
    await screen.findByText('Maria Silva');

    const nameField = screen.getByDisplayValue('Maria Silva');
    fireEvent.change(nameField, { target: { value: '   ' } });
    expect(
      await screen.findByText(/informe o nome exibido/i),
    ).toBeInTheDocument();
    expect(nameField).toHaveAttribute('aria-invalid', 'true');

    const photoField = screen.getByPlaceholderText('https://...');
    fireEvent.change(photoField, { target: { value: 'javascript:alert(1)' } });
    expect(await screen.findByText(/url de foto válida/i)).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /^salvar$/i })[0]);
    expect(mockedSave).not.toHaveBeenCalled();
    expect(
      await screen.findByText(/confira os campos destacados/i),
    ).toBeInTheDocument();

    fireEvent.change(nameField, { target: { value: 'Maria Dev' } });
    fireEvent.change(photoField, {
      target: { value: 'https://exemplo.com/foto.png' },
    });
    fireEvent.click(screen.getAllByRole('button', { name: /^salvar$/i })[0]);

    await waitFor(() => expect(mockedSave).toHaveBeenCalledTimes(1));
    expect(mockedSave.mock.calls[0][0].displayName).toBe('Maria Dev');
    expect(mockedSave.mock.calls[0][0].photoUrl).toBe(
      'https://exemplo.com/foto.png',
    );
  });

  it('headline tem maxLength 120 e bio 500; headline legada longa bloqueia o save', async () => {
    mockedGetMine.mockResolvedValue({
      ...fullPortfolio,
      headline: 'a'.repeat(3000),
    });
    renderEditor();
    await screen.findByText('Maria Silva');

    const headlineField = screen.getByDisplayValue('a'.repeat(3000));
    expect(headlineField).toHaveAttribute('maxLength', '120');
    // Bio virou editor rico: limite de 500 é de texto puro, aplicado
    // pelo editor, e o conteúdo legado aparece formatável.
    expect(screen.getByText(/13\/500 caracteres/)).toBeInTheDocument();
    expect(
      await screen.findByText(/headline deve ter no máximo 120/i),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByDisplayValue('Maria Silva'), {
      target: { value: 'Maria Dev' },
    });
    fireEvent.click(screen.getAllByRole('button', { name: /^salvar$/i })[0]);
    expect(mockedSave).not.toHaveBeenCalled();
  });

  it('link de projeto invalido mostra erro inline e bloqueia o save', async () => {
    renderEditor();
    await screen.findByText('Maria Silva');

    fireEvent.click(
      screen.getByRole('button', { name: 'Editar item Projeto sem link' }),
    );
    const linkField = screen.getByLabelText(/link do projeto 2/i);
    fireEvent.change(linkField, { target: { value: 'javascript:alert(1)' } });
    expect(
      (await screen.findAllByText(/use um link válido/i)).length,
    ).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getAllByRole('button', { name: /^salvar$/i })[0]);
    expect(mockedSave).not.toHaveBeenCalled();

    fireEvent.change(linkField, {
      target: { value: 'https://exemplo.com/sem-link' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Editar item Projeto link inválido' }),
    );
    fireEvent.change(screen.getByLabelText(/link do projeto 3/i), {
      target: { value: '' },
    });
    fireEvent.click(screen.getAllByRole('button', { name: /^salvar$/i })[0]);
    await waitFor(() => expect(mockedSave).toHaveBeenCalledTimes(1));
    const savedProjects = mockedSave.mock.calls[0][0].sections.find(
      (section) => section.type === 'PROJECTS',
    );
    expect(savedProjects?.items[1].linkUrl).toBe(
      'https://exemplo.com/sem-link',
    );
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

describe('GenericTemplate (personalização e landing)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedSave.mockImplementation(async (data) => data);
  });

  it('público é landing full-screen com tema, logo e CTA salvos', async () => {
    mockedGetByUsername.mockResolvedValue({
      ...fullPortfolio,
      backgroundColor: '#FFF8E7',
      headingFont: 'Playfair Display',
      logoText: 'MS',
      ctaText: 'Vamos conversar',
      heroAlignment: 'center',
      buttonStyle: 'outline',
    });
    const { container } = renderPublic();
    expect(await screen.findByText('Vamos conversar')).toBeInTheDocument();
    expect(screen.getByText('MS')).toBeInTheDocument();
    const landing = container.querySelector('[data-landing="true"]');
    expect(landing).not.toBeNull();
    expect(landing).toHaveAttribute('data-hero-align', 'center');
    expect(landing).toHaveAttribute('data-button-style', 'outline');
    expect((landing as HTMLElement).style.getPropertyValue('--pf-bg')).toBe(
      '#FFF8E7',
    );
  });

  it('showNavbar=false esconde a barra do portfólio', async () => {
    mockedGetByUsername.mockResolvedValue({
      ...fullPortfolio,
      showNavbar: false,
    });
    renderPublic();
    await screen.findByText('Projeto X');
    expect(screen.queryByText('Contrate-me')).not.toBeInTheDocument();
  });

  it(
    'editor oferece fontes, cores, paletas e layout e salva',
    { timeout: 20000 },
    async () => {
      mockedGetMine.mockResolvedValue(portfolio);
      renderEditor();
      await screen.findByText('Maria Silva');

      const headingFont = screen.getByLabelText('Fonte dos títulos');
      expect(
        headingFont.querySelector('option[value="Playfair Display"]'),
      ).not.toBeNull();
      fireEvent.change(headingFont, { target: { value: 'Poppins' } });
      fireEvent.change(screen.getByLabelText('Fundo da página (seletor)'), {
        target: { value: '#fff8e7' },
      });
      fireEvent.change(screen.getByLabelText('Alinhamento do hero'), {
        target: { value: 'center' },
      });
      fireEvent.click(screen.getByText('Azul oceano').closest('button')!);

      fireEvent.click(screen.getAllByRole('button', { name: /^salvar$/i })[0]);
      await waitFor(() => expect(mockedSave).toHaveBeenCalledTimes(1));
      const saved = mockedSave.mock.calls[0][0];
      expect(saved.headingFont).toBe('Poppins');
      expect(saved.backgroundColor).toBe('#F5FAFF');
      expect(saved.heroAlignment).toBe('center');
    },
  );
});

describe('GenericTemplate (foto: upload e ajuste #80)', () => {
  const withPhoto: Portfolio = {
    ...portfolio,
    photoUrl: 'https://exemplo.com/foto.png',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    usePortfolioDraftStore.getState().clearDraft();
    mockedSave.mockImplementation(async (data) => data);
    useAuthStore.setState({ user: null, authenticated: false });
  });

  const renderEditor = () =>
    renderWithProviders(
      <ToastProvider>
        <GenericTemplate editable />
      </ToastProvider>,
      '/editor',
    );

  it('upload chama a API e atualiza a photoUrl do rascunho', async () => {
    mockedGetMine.mockResolvedValue(portfolio);
    mockedUploadPhoto.mockResolvedValue('https://cdn.exemplo.com/nova.png');
    renderEditor();
    await screen.findByText('Maria Silva');

    const file = new File(['png'], 'foto.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('Enviar foto do portfólio'), {
      target: { files: [file] },
    });

    await waitFor(() => expect(mockedUploadPhoto).toHaveBeenCalledWith(file));
    await waitFor(() =>
      expect(screen.getByPlaceholderText('https://...')).toHaveValue(
        'https://cdn.exemplo.com/nova.png',
      ),
    );
    // Preview e controles aparecem; salvar persiste a URL nova.
    expect(screen.getByLabelText('Zoom da foto')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /^salvar$/i })[0]);
    await waitFor(() => expect(mockedSave).toHaveBeenCalledTimes(1));
    expect(mockedSave.mock.calls[0][0].photoUrl).toBe(
      'https://cdn.exemplo.com/nova.png',
    );
  });

  it('controles de zoom/tamanho/posição atualizam e salvam os ajustes', async () => {
    mockedGetMine.mockResolvedValue(withPhoto);
    renderEditor();
    await screen.findByText('Maria Silva');

    fireEvent.change(screen.getByLabelText('Zoom da foto'), {
      target: { value: '1.8' },
    });
    fireEvent.change(screen.getByLabelText('Tamanho da foto'), {
      target: { value: '90' },
    });
    fireEvent.change(screen.getByLabelText('Posição horizontal da foto'), {
      target: { value: '35' },
    });
    fireEvent.change(screen.getByLabelText('Posição vertical da foto'), {
      target: { value: '20' },
    });

    const heroImg = screen.getByAltText('Foto de Maria Silva');
    expect(heroImg.style.width).toBe('90%');
    expect(heroImg.style.left).toBe('35%');
    expect(heroImg.style.top).toBe('20%');
    expect(heroImg.style.transform).toContain('scale(1.8)');

    fireEvent.click(screen.getAllByRole('button', { name: /^salvar$/i })[0]);
    await waitFor(() => expect(mockedSave).toHaveBeenCalledTimes(1));
    const saved = mockedSave.mock.calls[0][0];
    expect(saved.photoZoom).toBe(1.8);
    expect(saved.photoSize).toBe(90);
    expect(saved.photoPositionX).toBe(35);
    expect(saved.photoPositionY).toBe(20);
  });

  it('arrastar no preview posiciona a foto', async () => {
    mockedGetMine.mockResolvedValue(withPhoto);
    renderEditor();
    await screen.findByText('Maria Silva');

    const preview = screen.getByLabelText(
      'Pré-visualização da foto. Arraste para posicionar.',
    );
    preview.getBoundingClientRect = () =>
      ({
        width: 200,
        height: 150,
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: 200,
        bottom: 150,
        toJSON: () => ({}),
      }) as DOMRect;
    fireEvent.pointerDown(preview, { clientX: 100, clientY: 75, pointerId: 1 });
    fireEvent.pointerMove(preview, { clientX: 80, clientY: 90, pointerId: 1 });
    fireEvent.pointerUp(preview, { pointerId: 1 });

    // -20px em 200 = -10% (50 -> 40); +15px em 150 = +10% (13 -> 23).
    const heroImg = screen.getByAltText('Foto de Maria Silva');
    expect(heroImg.style.left).toBe('40%');
    expect(heroImg.style.top).toBe('23%');
  });

  it('remover foto limpa URL e ajustes', async () => {
    mockedGetMine.mockResolvedValue({ ...withPhoto, photoZoom: 2 });
    renderEditor();
    await screen.findByText('Maria Silva');

    fireEvent.click(screen.getByText('Remover foto'));
    expect(screen.getByPlaceholderText('https://...')).toHaveValue('');
    expect(screen.queryByLabelText('Zoom da foto')).not.toBeInTheDocument();
  });

  it('página pública aplica o ajuste salvo; sem ajuste, sem estilo inline', async () => {
    mockedGetByUsername.mockResolvedValue({
      ...withPhoto,
      photoZoom: 1.5,
      photoPositionX: 40,
      photoPositionY: 10,
      photoSize: 80,
    });
    renderWithProviders(
      <ToastProvider>
        <Routes>
          <Route path="/:username" element={<GenericTemplate />} />
        </Routes>
      </ToastProvider>,
      '/maria',
    );
    const img = await screen.findByAltText('Foto de Maria Silva');
    expect(img.style.width).toBe('80%');
    expect(img.style.left).toBe('40%');
    expect(img.style.transform).toContain('scale(1.5)');
  });

  it('página pública sem ajuste mantém o visual padrão', async () => {
    mockedGetByUsername.mockResolvedValue(withPhoto);
    renderWithProviders(
      <ToastProvider>
        <Routes>
          <Route path="/:username" element={<GenericTemplate />} />
        </Routes>
      </ToastProvider>,
      '/maria',
    );
    const img = await screen.findByAltText('Foto de Maria Silva');
    expect(img.style.width).toBe('');
    expect(img.style.transform).toBe('');
  });
});

describe('GenericTemplate (logo em imagem #106)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    usePortfolioDraftStore.getState().clearDraft();
    mockedSave.mockImplementation(async (data) => data);
    useAuthStore.setState({ user: null, authenticated: false });
  });

  it('público mostra a logo em imagem com alt e altura salvos', async () => {
    mockedGetByUsername.mockResolvedValue({
      ...fullPortfolio,
      logoText: 'MS',
      logoImageUrl: 'https://cdn.exemplo.com/logo.svg',
      logoImageAlt: 'Logo da Maria',
      logoImageHeight: 56,
      logoAlignment: 'center',
    });
    renderPublic();
    const img = await screen.findByAltText('Logo da Maria');
    expect(img).toHaveAttribute('src', 'https://cdn.exemplo.com/logo.svg');
    expect(img.style.height).toBe('56px');
    expect(screen.queryByText('MS')).not.toBeInTheDocument();
  });

  it('editor envia logo, mostra preview/controles e salva; remover volta ao texto', async () => {
    mockedGetMine
      .mockResolvedValueOnce({ ...portfolio, logoText: 'MS' })
      .mockResolvedValue({
        ...portfolio,
        logoText: 'MS',
        logoImageUrl: 'https://cdn.exemplo.com/logo.png',
      });
    mockedUploadLogo.mockResolvedValue('https://cdn.exemplo.com/logo.png');
    renderEditor();
    await screen.findByText('Maria Silva');

    const file = new File(['png'], 'logo.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('Enviar logo do portfólio'), {
      target: { files: [file] },
    });
    await waitFor(() => expect(mockedUploadLogo).toHaveBeenCalledWith(file));
    expect(
      await screen.findByLabelText('Texto alternativo da logo'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Altura da logo')).toBeInTheDocument();
    expect(screen.getByLabelText('Alinhamento da logo')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Remover logo').closest('button')!);
    await waitFor(() =>
      expect(
        screen.queryByLabelText('Texto alternativo da logo'),
      ).not.toBeInTheDocument(),
    );
    expect(screen.getAllByText('MS').length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText('Enviar logo do portfólio'), {
      target: { files: [file] },
    });
    await screen.findByLabelText('Texto alternativo da logo');
    fireEvent.click(screen.getAllByRole('button', { name: /^salvar$/i })[0]);
    await waitFor(() => expect(mockedSave).toHaveBeenCalledTimes(1));
    expect(mockedSave.mock.calls[0][0].logoImageUrl).toBe(
      'https://cdn.exemplo.com/logo.png',
    );
  });
});

describe('GenericTemplate (descartar e round-trip #110 #111 #116)', () => {
  const saved: Portfolio = {
    ...portfolio,
    photoUrl: 'https://exemplo.com/foto.png',
    sections: [
      ...portfolio.sections,
      {
        id: 9,
        type: 'CONTACT',
        title: 'Vamos conversar?',
        text: 'Me chama!',
        visible: true,
        sortOrder: 3,
        items: [
          {
            title: 'GitHub',
            subtitle: null,
            description: null,
            imageUrl: null,
            linkUrl: 'https://github.com/maria',
            sortOrder: 0,
            icon: 'github',
          },
        ],
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    usePortfolioDraftStore.getState().clearDraft();
    mockedGetMine.mockResolvedValue(saved);
    mockedSave.mockImplementation(async (data) => data);
    mockedGetMyPosts.mockResolvedValue([
      {
        id: 7,
        title: 'Post longo',
        description: null,
        content: 'texto '.repeat(400),
        imageURL: 'https://exemplo.com/post.png',
        reactionCount: 0,
        commentCount: 0,
      },
    ]);
  });

  const renderEditor = () =>
    renderWithProviders(
      <ToastProvider>
        <GenericTemplate editable />
      </ToastProvider>,
      '/editor',
    );

  it(
    'reabrir o editor mostra foto e contatos salvos',
    { timeout: 20000 },
    async () => {
      renderEditor();
      await screen.findByText('Maria Silva');
      expect(screen.getByPlaceholderText('https://...')).toHaveValue(
        'https://exemplo.com/foto.png',
      );
      expect(screen.getByLabelText('GitHub')).toBeInTheDocument();
    },
  );

  it(
    'descartar com confirmação volta ao estado salvo',
    { timeout: 20000 },
    async () => {
      const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
      renderEditor();
      await screen.findByText('Maria Silva');

      fireEvent.change(screen.getByDisplayValue('Maria Silva'), {
        target: { value: 'Nome alterado' },
      });
      expect(screen.getByText('Alterações pendentes')).toBeInTheDocument();

      fireEvent.click(
        screen.getByRole('button', { name: /descartar/i, hidden: true }),
      );
      expect(confirmSpy).toHaveBeenCalled();
      expect(
        await screen.findByDisplayValue('Maria Silva'),
      ).toBeInTheDocument();
      expect(screen.getByText('Salvo')).toBeInTheDocument();
      expect(usePortfolioDraftStore.getState().draft).toBeNull();
      confirmSpy.mockRestore();
    },
  );

  it(
    'descartar sem confirmar mantém as alterações',
    { timeout: 20000 },
    async () => {
      const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
      renderEditor();
      await screen.findByText('Maria Silva');
      fireEvent.change(screen.getByDisplayValue('Maria Silva'), {
        target: { value: 'Nome alterado' },
      });
      fireEvent.click(
        screen.getByRole('button', { name: /descartar/i, hidden: true }),
      );
      expect(screen.getByDisplayValue('Nome alterado')).toBeInTheDocument();
      confirmSpy.mockRestore();
    },
  );

  it(
    'publicações salvam só o postId, sem cópia do texto do post',
    { timeout: 20000 },
    async () => {
      const user = userEvent.setup();
      renderEditor();
      await screen.findByText('Maria Silva');
      await user.click(
        screen.getByRole('button', { name: /adicionar publicações/i }),
      );
      await user.click(
        await screen.findByRole('button', { name: /post longo/i }),
      );
      fireEvent.click(screen.getAllByRole('button', { name: /^salvar$/i })[0]);
      await waitFor(() => expect(mockedSave).toHaveBeenCalledTimes(1));
      const payload = mockedSave.mock.calls[0][0];
      const posts = payload.sections.find(
        (section) => section.type === 'POSTS',
      );
      expect(posts?.items[0].postId).toBe(7);
      expect(posts?.items[0].description).toBeNull();
      expect(posts?.items[0].title).toBeNull();
      // Foto e contatos intactos no mesmo salvar.
      expect(payload.photoUrl).toBe('https://exemplo.com/foto.png');
      const contact = payload.sections.find(
        (section) => section.type === 'CONTACT',
      );
      expect(contact?.items[0].linkUrl).toBe('https://github.com/maria');
    },
  );
});

describe('GenericTemplate (alinhamento e edição inline #112 #118)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    usePortfolioDraftStore.getState().clearDraft();
    // fullPortfolio tem um link inválido de propósito (teste de
    // validação); aqui o salvar precisa passar.
    mockedGetMine.mockResolvedValue({
      ...fullPortfolio,
      sections: fullPortfolio.sections.map((section) => ({
        ...section,
        items: section.items.map((item) => ({
          ...item,
          linkUrl: item.linkUrl?.startsWith('javascript:')
            ? null
            : item.linkUrl,
        })),
      })),
    });
    mockedSave.mockImplementation(async (data) => data);
    useAuthStore.setState({ user: null, authenticated: false });
  });

  it(
    'edita título da seção e item da navbar inline, alinha e salva',
    { timeout: 20000 },
    async () => {
      const user = userEvent.setup();
      renderEditor();
      await screen.findByText('Maria Silva');

      await user.click(
        screen.getByRole('button', {
          name: /editar título da seção projetos: projetos em destaque/i,
        }),
      );
      const titleField = screen.getByLabelText('Título da seção Projetos');
      await user.clear(titleField);
      await user.type(titleField, 'Trabalhos selecionados{Enter}');
      expect(
        await screen.findByRole('button', {
          name: /editar título da seção projetos: trabalhos selecionados/i,
        }),
      ).toBeInTheDocument();

      await user.click(
        screen.getByRole('button', {
          name: /editar item projetos da barra de navegação: projetos/i,
        }),
      );
      const navField = screen.getByLabelText(
        'Item Projetos da barra de navegação',
      );
      await user.clear(navField);
      await user.type(navField, 'Trabalhos{Enter}');

      await user.click(
        screen.getByRole('button', {
          name: /alinhar texto da seção projetos: centralizado/i,
        }),
      );
      expect(
        screen.getByRole('button', {
          name: /alinhar texto da seção projetos: centralizado/i,
        }),
      ).toHaveAttribute('aria-pressed', 'true');

      // Slider de largura da caixa de texto (40–100%) com preview.
      const widthSlider = screen.getByLabelText(
        /largura texto da seção projetos em porcentagem/i,
      );
      fireEvent.change(widthSlider, { target: { value: '60' } });
      expect(widthSlider).toHaveValue('60');

      fireEvent.click(screen.getAllByRole('button', { name: /^salvar$/i })[0]);
      await waitFor(() => expect(mockedSave).toHaveBeenCalledTimes(1));
      const saved = mockedSave.mock.calls[0][0];
      const projects = saved.sections.find(
        (section) => section.type === 'PROJECTS',
      );
      expect(projects?.title).toBe('Trabalhos selecionados');
      expect(projects?.textAlignment).toBe('center');
      expect(projects?.textWidthPercent).toBe(60);
      expect(saved.navProjectsLabel).toBe('Trabalhos');
      // Seções não tocadas mantêm o padrão antigo (sem alinhamento).
      expect(
        saved.sections.find((section) => section.type === 'ABOUT')
          ?.textAlignment,
      ).toBeUndefined();
    },
  );

  it(
    'Esc cancela e título vazio não confirma',
    { timeout: 20000 },
    async () => {
      const user = userEvent.setup();
      renderEditor();
      await screen.findByText('Maria Silva');

      await user.click(
        screen.getByRole('button', {
          name: /editar título da seção sobre: sobre mim/i,
        }),
      );
      const aboutField = screen.getByLabelText('Título da seção Sobre');
      await user.clear(aboutField);
      await user.type(aboutField, 'Texto descartado{Escape}');
      expect(
        await screen.findByRole('button', {
          name: /editar título da seção sobre: sobre mim/i,
        }),
      ).toBeInTheDocument();

      await user.click(
        screen.getByRole('button', {
          name: /editar título da seção contato: vamos conversar\?/i,
        }),
      );
      const contactField = screen.getByLabelText('Título da seção Contato');
      await user.clear(contactField);
      await user.type(contactField, '{Enter}');
      expect(
        await screen.findByText(/o texto não pode ficar vazio/i),
      ).toBeInTheDocument();
      await user.type(contactField, 'Fale comigo{Enter}');
      expect(
        await screen.findByRole('button', {
          name: /editar título da seção contato: fale comigo/i,
        }),
      ).toBeInTheDocument();
    },
  );

  it('público aplica rótulos da navbar e alinhamento salvos', async () => {
    mockedGetByUsername.mockResolvedValue({
      ...fullPortfolio,
      navProjectsLabel: 'Trabalhos',
      navAboutLabel: 'Quem sou',
      sections: fullPortfolio.sections.map((section) =>
        section.type === 'PROJECTS'
          ? {
              ...section,
              textAlignment: 'justify' as const,
              titleAlignment: 'right' as const,
              titleWidthPercent: 55,
              textWidthPercent: 70,
            }
          : section,
      ),
    });
    const { container } = renderPublic();
    expect(
      await screen.findByRole('link', { name: 'Trabalhos' }),
    ).toHaveAttribute('href', '#pf-projects');
    expect(screen.getByRole('link', { name: 'Quem sou' })).toHaveAttribute(
      'href',
      '#pf-about',
    );
    expect(container.querySelector('#pf-projects')).toHaveAttribute(
      'data-text-alignment',
      'justify',
    );
    expect(container.querySelector('#pf-projects')).toHaveAttribute(
      'data-title-alignment',
      'right',
    );
    const projectsSection = container.querySelector(
      '#pf-projects',
    ) as HTMLElement;
    expect(projectsSection.style.getPropertyValue('--pf-title-width')).toBe(
      '55%',
    );
    expect(projectsSection.style.getPropertyValue('--pf-text-width')).toBe(
      '70%',
    );
    // Sem alinhamento salvo, nenhum atributo: visual padrão intacto.
    expect(container.querySelector('#pf-about')).not.toHaveAttribute(
      'data-text-alignment',
    );
    expect(container.querySelector('#pf-about')).not.toHaveAttribute(
      'data-title-alignment',
    );
  });
});

describe('GenericTemplate (formas da foto e foto do card #113/#120)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    usePortfolioDraftStore.getState().clearDraft();
    mockedSave.mockImplementation(async (data) => data);
    useAuthStore.setState({ user: null, authenticated: false });
  });

  const renderEditor = () =>
    renderWithProviders(
      <ToastProvider>
        <GenericTemplate editable />
      </ToastProvider>,
      '/editor',
    );

  it('forma e rotação da foto salvam e aparecem no hero', async () => {
    mockedGetMine.mockResolvedValue({
      ...portfolio,
      photoUrl: 'https://exemplo.com/foto.png',
    });
    const { container } = renderEditor();
    await screen.findByText('Maria Silva');
    expect(screen.getByPlaceholderText('https://...')).toHaveValue(
      'https://exemplo.com/foto.png',
    );

    fireEvent.click(await screen.findByText('Arco'));
    fireEvent.change(screen.getByLabelText('Rotação da foto'), {
      target: { value: '15' },
    });
    expect(container.querySelector('.pf-hero-art')).toHaveAttribute(
      'data-shape',
      'arch',
    );
    expect(
      screen.getByAltText('Foto de Maria Silva').style.transform,
    ).toContain('rotate(15deg)');
    expect(screen.getByText('Editar foto')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /^salvar$/i })[0]);
    await waitFor(() => expect(mockedSave).toHaveBeenCalledTimes(1));
    expect(mockedSave.mock.calls[0][0].photoShape).toBe('arch');
    expect(mockedSave.mock.calls[0][0].photoRotation).toBe(15);
  });

  it('clicar na foto do card troca a imagem e salvar persiste no item', async () => {
    mockedGetMine.mockResolvedValue(portfolio);
    mockedUploadCardImage.mockResolvedValue(
      'https://cdn.exemplo.com/card.webp',
    );
    renderEditor();
    await screen.findByText('Maria Silva');

    expect(
      screen.getByRole('button', { name: /trocar foto do card projeto x/i }),
    ).toBeInTheDocument();
    const file = new File(['png'], 'card.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('Enviar foto do card'), {
      target: { files: [file] },
    });
    // Sem clique prévio no card não há alvo: nada sobe.
    expect(mockedUploadCardImage).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole('button', { name: /trocar foto do card projeto x/i }),
    );
    fireEvent.change(screen.getByLabelText('Enviar foto do card'), {
      target: { files: [file] },
    });
    await waitFor(() =>
      expect(mockedUploadCardImage).toHaveBeenCalledWith(file),
    );

    fireEvent.click(screen.getAllByRole('button', { name: /^salvar$/i })[0]);
    await waitFor(() => expect(mockedSave).toHaveBeenCalledTimes(1));
    const projects = mockedSave.mock.calls[0][0].sections.find(
      (section) => section.type === 'PROJECTS',
    );
    expect(projects?.items[0].imageUrl).toBe(
      'https://cdn.exemplo.com/card.webp',
    );
  });
});
