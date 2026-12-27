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
          <Route path="/p/:username" element={<GenericTemplate />} />
        </Routes>
      </ToastProvider>,
      '/p/maria',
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
          <Route path="/p/:username" element={<GenericTemplate />} />
        </Routes>
      </ToastProvider>,
      '/p/maria',
    );
    const img = await screen.findByAltText('Foto de Maria Silva');
    expect(img.style.width).toBe('');
    expect(img.style.transform).toBe('');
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
