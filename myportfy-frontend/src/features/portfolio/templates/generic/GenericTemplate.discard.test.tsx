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
  saveMyPortfolio: vi.fn(),
  uploadPortfolioCardImage: vi.fn(),
  uploadPortfolioLogo: vi.fn(),
  uploadPortfolioPhoto: vi.fn(),
}));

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
        publicId: 'post-7',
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
    'publicações salvam só o postPublicId, sem cópia do texto do post',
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
      expect(posts?.items[0].postPublicId).toBe('post-7');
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
