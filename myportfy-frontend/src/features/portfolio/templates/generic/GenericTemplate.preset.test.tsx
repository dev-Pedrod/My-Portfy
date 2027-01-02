import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '../../../../shared/ui/toast';
import { renderWithProviders } from '../../../../test/render';
import { createMyPreset } from '../../api/portfolio';
import { GenericTemplate } from '.';
import { usePortfolioDraftStore } from '../../store';
import {
  mockedGetMine,
  mockedGetMyPosts,
  portfolio,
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

const mockedCreateMyPreset = vi.mocked(createMyPreset);

describe('GenericTemplate (salvar seção como preset, #653)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    usePortfolioDraftStore.getState().clearDraft();
    mockedGetMine.mockResolvedValue(portfolio);
    mockedGetMyPosts.mockResolvedValue([]);
    mockedCreateMyPreset.mockImplementation(async (name, section) => ({
      publicId: 'preset-1',
      name,
      section,
    }));
  });

  const renderEditor = () =>
    renderWithProviders(
      <ToastProvider>
        <GenericTemplate editable />
      </ToastProvider>,
      '/editor',
    );

  const openPresetDialog = async (user: ReturnType<typeof userEvent.setup>) => {
    renderEditor();
    await screen.findByText('Maria Silva');
    const button = screen.getByRole('button', {
      name: 'Salvar seção Projetos como preset',
      hidden: true,
    });
    await user.click(button);
    return screen.findByRole('dialog', { name: 'Salvar como preset' });
  };

  it(
    'abrir o diálogo não salva; cancelar também não',
    { timeout: 20000 },
    async () => {
      const user = userEvent.setup();
      const dialog = await openPresetDialog(user);
      expect(mockedCreateMyPreset).not.toHaveBeenCalled();
      await user.click(
        within(dialog).getByRole('button', { name: 'Cancelar' }),
      );
      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
      );
      expect(mockedCreateMyPreset).not.toHaveBeenCalled();
    },
  );

  it(
    'confirmar com nome salva exatamente 1 vez com o nome digitado',
    { timeout: 20000 },
    async () => {
      const user = userEvent.setup();
      const dialog = await openPresetDialog(user);
      const input = within(dialog).getByLabelText('Nome do preset');
      // Valor inicial = título da seção.
      expect(input).toHaveValue('Projetos em destaque');
      await user.clear(input);
      await user.type(input, 'Meus projetos');
      await user.click(within(dialog).getByRole('button', { name: 'Salvar' }));
      await waitFor(() =>
        expect(mockedCreateMyPreset).toHaveBeenCalledTimes(1),
      );
      expect(mockedCreateMyPreset.mock.calls[0][0]).toBe('Meus projetos');
      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
      );
    },
  );

  it('nome vazio não salva', { timeout: 20000 }, async () => {
    const user = userEvent.setup();
    const dialog = await openPresetDialog(user);
    const input = within(dialog).getByLabelText('Nome do preset');
    await user.clear(input);
    expect(
      within(dialog).getByRole('button', { name: 'Salvar' }),
    ).toBeDisabled();
    expect(mockedCreateMyPreset).not.toHaveBeenCalled();
  });
});
