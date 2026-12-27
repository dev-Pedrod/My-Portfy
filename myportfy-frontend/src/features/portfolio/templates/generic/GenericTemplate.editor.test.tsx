import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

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

describe('GenericTemplate (editor)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedGetMine.mockResolvedValue(portfolio);
    mockedSave.mockImplementation(async (data) => data);
    mockedGetMyPosts.mockResolvedValue([
      {
        publicId: 'post-7',
        title: 'Meu post destaque',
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
      expect(posts?.items[0].postPublicId).toBe('post-7');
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
