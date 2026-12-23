import { afterEach, describe, expect, it, vi } from 'vitest';

import { assertGifWithinLimits } from './gif-image';

function makeFile(name: string, type: string, size: number): File {
  return new File([new Uint8Array(size)], name, { type });
}

function mockDecodedSize(width: number, height: number) {
  const createImageBitmapMock = vi.fn(async () => ({
    width,
    height,
    close: vi.fn(),
  }));
  vi.stubGlobal('createImageBitmap', createImageBitmapMock);
  return createImageBitmapMock;
}

describe('assertGifWithinLimits', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('arquivo que não é GIF passa sem decodificar', async () => {
    const decode = mockDecodedSize(4000, 4000);
    const jpg = makeFile('foto.jpg', 'image/jpeg', 6 * 1024 * 1024);
    await expect(assertGifWithinLimits(jpg)).resolves.toBeUndefined();
    expect(decode).not.toHaveBeenCalled();
  });

  it('GIF acima do peso permitido é rejeitado', async () => {
    const gif = makeFile('pesado.gif', 'image/gif', 6 * 1024 * 1024);
    await expect(assertGifWithinLimits(gif)).rejects.toThrow(/5MB/);
  });

  it('GIF com dimensão acima do limite é rejeitado', async () => {
    mockDecodedSize(2400, 1200);
    const gif = makeFile('grande.gif', 'image/gif', 1024 * 1024);
    await expect(assertGifWithinLimits(gif)).rejects.toThrow(/1600px/);
  });

  it('GIF dentro dos limites passa', async () => {
    mockDecodedSize(1200, 800);
    const gif = makeFile('ok.gif', 'image/gif', 1024 * 1024);
    await expect(assertGifWithinLimits(gif)).resolves.toBeUndefined();
  });
});
