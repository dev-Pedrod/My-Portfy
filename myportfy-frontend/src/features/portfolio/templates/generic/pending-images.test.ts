import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../api/portfolio', () => ({
  uploadPortfolioPhoto: vi.fn(),
  uploadPortfolioLogo: vi.fn(),
  uploadPortfolioCardImage: vi.fn(),
}));

import {
  uploadPortfolioCardImage,
  uploadPortfolioLogo,
  uploadPortfolioPhoto,
} from '../../api/portfolio';
import type { Portfolio } from '../../types';
import {
  dropStalePendingUrls,
  isPendingImageUrl,
  logoFileError,
  photoFileError,
  releasePendingImage,
  resolvePendingImages,
  stagePendingImage,
} from './pending-images';

const mockedPhoto = vi.mocked(uploadPortfolioPhoto);
const mockedLogo = vi.mocked(uploadPortfolioLogo);
const mockedCard = vi.mocked(uploadPortfolioCardImage);

const base: Portfolio = {
  publicId: 'pub-1',
  username: 'maria',
  displayName: 'Maria',
  headline: null,
  bio: null,
  photoUrl: null,
  logoImageUrl: null,
  sections: [
    {
      type: 'PROJECTS',
      title: 'Projetos',
      items: [{ title: 'X', imageUrl: null }],
    },
  ],
} as unknown as Portfolio;

const png = (name = 'foto.png', size = 100) =>
  new File([new Uint8Array(size)], name, { type: 'image/png' });

describe('pending-images (#1230)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    let seq = 0;
    URL.createObjectURL = vi.fn(() => `blob:local-${++seq}`);
    URL.revokeObjectURL = vi.fn();
  });

  it('validação espelha o servidor: tipo e tamanho', () => {
    expect(photoFileError(png())).toBeNull();
    expect(
      photoFileError(new File(['x'], 'a.gif', { type: 'image/gif' })),
    ).not.toBeNull();
    expect(photoFileError(png('grande.png', 16 * 1024 * 1024))).not.toBeNull();
    expect(
      logoFileError(new File(['<svg/>'], 'l.svg', { type: 'image/svg+xml' })),
    ).toBeNull();
    expect(
      logoFileError(
        new File([new Uint8Array(600 * 1024)], 'l.svg', {
          type: 'image/svg+xml',
        }),
      ),
    ).not.toBeNull();
  });

  it('resolve sobe foto, logo e card e troca as URLs no documento', async () => {
    mockedPhoto.mockResolvedValue('https://cdn/foto.png');
    mockedLogo.mockResolvedValue('https://cdn/logo.png');
    mockedCard.mockResolvedValue('https://cdn/card.png');

    const doc: Portfolio = {
      ...base,
      photoUrl: stagePendingImage(png(), 'photo'),
      logoImageUrl: stagePendingImage(png('logo.png'), 'logo'),
      sections: [
        {
          ...base.sections[0],
          items: [
            {
              title: 'X',
              subtitle: null,
              description: null,
              linkUrl: null,
              sortOrder: 0,
              imageUrl: stagePendingImage(png('card.png'), 'card'),
            },
          ],
        },
      ],
    };
    expect(isPendingImageUrl(doc.photoUrl)).toBe(true);

    const resolved = await resolvePendingImages(doc);
    expect(resolved.photoUrl).toBe('https://cdn/foto.png');
    expect(resolved.logoImageUrl).toBe('https://cdn/logo.png');
    expect(resolved.sections[0].items[0].imageUrl).toBe('https://cdn/card.png');
    // Registro limpo depois do sucesso: nada fica pendente.
    expect(isPendingImageUrl(doc.photoUrl)).toBe(false);
  });

  it('se um envio falha, nada muda e a pendência continua para tentar de novo', async () => {
    mockedPhoto.mockRejectedValue(new Error('falhou'));
    const doc: Portfolio = {
      ...base,
      photoUrl: stagePendingImage(png(), 'photo'),
    };
    await expect(resolvePendingImages(doc)).rejects.toThrow('falhou');
    expect(isPendingImageUrl(doc.photoUrl)).toBe(true);
  });

  it('sem pendências, devolve o mesmo documento sem chamar a API', async () => {
    const doc: Portfolio = {
      ...base,
      photoUrl: 'https://cdn/ja-hospedada.png',
    };
    await expect(resolvePendingImages(doc)).resolves.toBe(doc);
    expect(mockedPhoto).not.toHaveBeenCalled();
  });

  it('trocar a imagem libera a pendência anterior', () => {
    const first = stagePendingImage(png(), 'photo');
    const second = stagePendingImage(png('outra.png'), 'photo', first);
    expect(isPendingImageUrl(first)).toBe(false);
    expect(isPendingImageUrl(second)).toBe(true);
    releasePendingImage(second);
    expect(isPendingImageUrl(second)).toBe(false);
  });

  it('documento restaurado perde as URLs locais de outra sessão', () => {
    const doc: Portfolio = {
      ...base,
      photoUrl: 'blob:de-outra-sessao',
      sections: [
        {
          ...base.sections[0],
          items: [
            {
              title: 'X',
              subtitle: null,
              description: null,
              linkUrl: null,
              sortOrder: 0,
              imageUrl: 'blob:de-outra-sessao',
            },
          ],
        },
      ],
    };
    const cleaned = dropStalePendingUrls(doc);
    expect(cleaned.photoUrl).toBeNull();
    expect(cleaned.sections[0].items[0].imageUrl).toBeNull();
  });
});
