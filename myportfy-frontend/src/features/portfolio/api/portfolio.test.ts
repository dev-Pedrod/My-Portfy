import { beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '../../../shared/api/client';
import type { Portfolio } from '../types';
import { compressImage } from '../../../shared/lib/image-compression';
import {
  applyTemplatePreset,
  uploadPortfolioCardImage,
  uploadPortfolioPhoto,
} from './portfolio';

vi.mock('../../../shared/api/client', () => ({
  api: { get: vi.fn(), put: vi.fn(), post: vi.fn() },
  UPLOAD_TIMEOUT_MS: 180_000,
}));

vi.mock('../../../shared/lib/image-compression', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('../../../shared/lib/image-compression')
    >();
  return { ...actual, compressImage: vi.fn() };
});

const current: Portfolio = {
  id: 1,
  username: 'maria',
  displayName: 'Maria Silva',
  headline: 'Crio sites criativos.',
  bio: 'Bio da Maria.',
  photoUrl: 'https://exemplo.com/foto.png',
  accentColor: '#5CEBAE',
  headingFont: 'Montserrat',
  bodyFont: 'Open Sans',
  sections: [
    {
      id: 1,
      type: 'PROJECTS',
      title: 'Projetos',
      text: null,
      visible: true,
      sortOrder: 0,
      items: [
        {
          title: 'Projeto X',
          subtitle: null,
          description: 'Descrição X',
          imageUrl: null,
          linkUrl: 'https://exemplo.com/x',
          sortOrder: 0,
        },
      ],
    },
  ],
};

describe('applyTemplatePreset (#59)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.get).mockResolvedValue({ data: current } as never);
    vi.mocked(api.put).mockImplementation(
      async (_url: string, data: unknown) => ({ data }) as never,
    );
  });

  it('busca /templates/me e salva so cor/fontes, preservando o conteudo', async () => {
    const preset = {
      accentColor: '#FF8A7A',
      headingFont: 'Open Sans',
      bodyFont: 'Montserrat',
    };

    const saved = await applyTemplatePreset(preset);

    expect(api.get).toHaveBeenCalledWith('/templates/me');
    expect(api.put).toHaveBeenCalledWith('/templates/me', {
      ...current,
      ...preset,
    });
    expect(saved.displayName).toBe('Maria Silva');
    expect(saved.sections).toEqual(current.sections);
    expect(saved.accentColor).toBe('#FF8A7A');
  });
});

describe('uploadPortfolioPhoto (#80)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('comprime e envia multipart para /templates/me/photo, retornando a URL', async () => {
    const original = new File(['a'], 'foto.png', { type: 'image/png' });
    const compressed = new File(['b'], 'foto.webp', { type: 'image/webp' });
    vi.mocked(compressImage).mockResolvedValue(compressed);
    vi.mocked(api.post).mockResolvedValue({
      data: { photoUrl: 'https://cdn.exemplo.com/foto.webp' },
    } as never);

    await expect(uploadPortfolioPhoto(original)).resolves.toBe(
      'https://cdn.exemplo.com/foto.webp',
    );
    expect(compressImage).toHaveBeenCalledWith(
      original,
      expect.objectContaining({ quality: 0.92 }),
    );
    const [url, body, config] = vi.mocked(api.post).mock.calls[0];
    expect(url).toBe('/templates/me/photo');
    expect((body as FormData).get('file')).toBe(compressed);
    expect(config).toEqual({
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 180_000,
    });
  });
});

describe('uploadPortfolioCardImage (#120)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('comprime com preset de card e devolve a URL hospedada', async () => {
    const original = new File(['a'], 'card.png', { type: 'image/png' });
    const compressed = new File(['b'], 'card.webp', { type: 'image/webp' });
    vi.mocked(compressImage).mockResolvedValue(compressed);
    vi.mocked(api.post).mockResolvedValue({
      data: { photoUrl: 'https://cdn.exemplo.com/card.webp' },
    } as never);

    await expect(uploadPortfolioCardImage(original)).resolves.toBe(
      'https://cdn.exemplo.com/card.webp',
    );
    expect(compressImage).toHaveBeenCalledWith(
      original,
      expect.objectContaining({ maxDimension: 1600, quality: 0.9 }),
    );
    expect(vi.mocked(api.post).mock.calls[0][0]).toBe('/templates/me/photo');
  });
});
