import { beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '../../../shared/api/client';
import { uploadPostImage } from './posts';

vi.mock('../../../shared/api/client', () => ({
  api: { post: vi.fn() },
  UPLOAD_TIMEOUT_MS: 180_000,
}));

const postMock = vi.mocked(api.post);

describe('uploadPostImage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    postMock.mockResolvedValue({ status: 201 } as never);
  });

  it('envia o arquivo original no FormData, sem reencodar (#523)', async () => {
    const original = new File(['original'], 'foto.jpg', {
      type: 'image/jpeg',
    });

    await uploadPostImage('post-7', original);

    expect(postMock).toHaveBeenCalledTimes(1);
    const [url, body] = postMock.mock.calls[0];
    expect(url).toBe('/posts/upload-image/post-7');
    expect(body).toBeInstanceOf(FormData);
    expect((body as FormData).get('file')).toBe(original);
  });
});
