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
