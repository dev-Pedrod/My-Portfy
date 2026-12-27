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
