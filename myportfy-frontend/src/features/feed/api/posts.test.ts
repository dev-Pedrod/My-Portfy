import { beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '../../../shared/api/client';
import { compressImage } from '../../../shared/lib/image-compression';
import { uploadPostImage } from './posts';

vi.mock('../../../shared/api/client', () => ({
  api: { post: vi.fn() },
  UPLOAD_TIMEOUT_MS: 180_000,
}));

vi.mock('../../../shared/lib/image-compression', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('../../../shared/lib/image-compression')
    >();
  return { ...actual, compressImage: vi.fn() };
});

const postMock = vi.mocked(api.post);
const compressMock = vi.mocked(compressImage);

describe('uploadPostImage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    postMock.mockResolvedValue({ status: 201 } as never);
  });

  it('comprime a imagem antes de enviar no FormData', async () => {
    const original = new File(['original'], 'foto.jpg', {
      type: 'image/jpeg',
    });
    const compressed = new File(['webp'], 'foto.webp', {
      type: 'image/webp',
    });
    compressMock.mockResolvedValue(compressed);

    await uploadPostImage(7, original);

    expect(compressMock).toHaveBeenCalledWith(
      original,
      expect.objectContaining({ quality: 0.92 }),
    );
    expect(postMock).toHaveBeenCalledTimes(1);
    const [url, body] = postMock.mock.calls[0];
    expect(url).toBe('/posts/upload-image/7');
    expect(body).toBeInstanceOf(FormData);
    expect((body as FormData).get('file')).toBe(compressed);
  });
});
