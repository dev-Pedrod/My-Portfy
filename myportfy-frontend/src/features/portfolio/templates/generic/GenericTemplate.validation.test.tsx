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
