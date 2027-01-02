import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '../../../auth';
import { usePortfolioDraftStore } from '../../store';
import {
  fullPortfolio,
  mockedGetByUsername,
  mockedGetMine,
  mockedSave,
  mockedUploadLogo,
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

  it('anexar logo não envia; o upload é no Salvar e remover volta ao texto (#1230)', async () => {
    mockedGetMine.mockResolvedValue({ ...portfolio, logoText: 'MS' });
    mockedUploadLogo.mockResolvedValue('https://cdn.exemplo.com/logo.png');
    URL.createObjectURL = vi.fn(() => 'blob:previa-logo');
    URL.revokeObjectURL = vi.fn();
    renderEditor();
    await screen.findByText('Maria Silva');

    const file = new File(['png'], 'logo.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('Enviar logo do portfólio'), {
      target: { files: [file] },
    });
    // Nada sobe ao anexar (#1230); a prévia local já mostra os controles.
    expect(mockedUploadLogo).not.toHaveBeenCalled();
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
    expect(mockedUploadLogo).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole('button', { name: /^salvar$/i })[0]);
    await waitFor(() => expect(mockedUploadLogo).toHaveBeenCalledWith(file));
    await waitFor(() => expect(mockedSave).toHaveBeenCalledTimes(1));
    expect(mockedSave.mock.calls[0][0].logoImageUrl).toBe(
      'https://cdn.exemplo.com/logo.png',
    );
  });
});
