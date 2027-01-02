import { beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '../../../shared/api/client';
import {
  addPostImage,
  removePostImage,
  reorderPostImages,
  updatePostImageFrame,
} from './posts';

vi.mock('../../../shared/api/client', () => ({
  api: { post: vi.fn(), delete: vi.fn(), patch: vi.fn(), put: vi.fn() },
  UPLOAD_TIMEOUT_MS: 180_000,
}));

const postMock = vi.mocked(api.post);
const deleteMock = vi.mocked(api.delete);
const patchMock = vi.mocked(api.patch);
const putMock = vi.mocked(api.put);

describe('galeria de imagens do post (#559)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    postMock.mockResolvedValue({ status: 201 } as never);
    deleteMock.mockResolvedValue({ status: 204 } as never);
    patchMock.mockResolvedValue({ status: 200 } as never);
  });

  it('adiciona a imagem enviando o arquivo original no FormData, sem reencodar (#523)', async () => {
    const original = new File(['original'], 'foto.jpg', {
      type: 'image/jpeg',
    });

    await addPostImage('post-7', original);

    expect(postMock).toHaveBeenCalledTimes(1);
    const [url, body] = postMock.mock.calls[0];
    expect(url).toBe('/posts/post-7/images');
    expect(body).toBeInstanceOf(FormData);
    expect((body as FormData).get('file')).toBe(original);
  });

  it('remove a imagem da galeria pelo publicId dela', async () => {
    await removePostImage('post-7', 'img-1');

    expect(deleteMock).toHaveBeenCalledWith('/posts/post-7/images/img-1');
  });

  it('reordena a galeria enviando os publicIds na ordem desejada', async () => {
    await reorderPostImages('post-7', ['img-3', 'img-1', 'img-2']);

    expect(putMock).toHaveBeenCalledWith('/posts/post-7/images/order', {
      imageIds: ['img-3', 'img-1', 'img-2'],
    });
  });

  it('grava o ajuste da foto (#1014) no PATCH do frame, com o corte ou null', async () => {
    await updatePostImageFrame('post-7', 'img-1', {
      focusX: 0.25,
      focusY: 0.75,
      scale: 2,
      detailCrop: { x: 0.1, y: 0.1, width: 0.8, height: 0.6 },
    });
    expect(patchMock).toHaveBeenCalledWith('/posts/post-7/images/img-1/frame', {
      focusX: 0.25,
      focusY: 0.75,
      scale: 2,
      detailCrop: { x: 0.1, y: 0.1, width: 0.8, height: 0.6 },
    });

    await updatePostImageFrame('post-7', 'img-1', {
      focusX: 0.5,
      focusY: 0.5,
      scale: 1,
      detailCrop: null,
    });
    expect(patchMock).toHaveBeenCalledWith('/posts/post-7/images/img-1/frame', {
      focusX: 0.5,
      focusY: 0.5,
      scale: 1,
      detailCrop: null,
    });
  });
});
