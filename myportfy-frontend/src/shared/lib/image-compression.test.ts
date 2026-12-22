import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  compressImage,
  computeTargetSize,
  shouldSkipCompression,
  SKIP_COMPRESSION_MAX_BYTES,
} from './image-compression';

describe('computeTargetSize', () => {
  it('reduz o maior lado para 1600 mantendo a proporção', () => {
    expect(computeTargetSize(4000, 3000)).toEqual({
      width: 1600,
      height: 1200,
    });
    expect(computeTargetSize(3000, 4000)).toEqual({
      width: 1200,
      height: 1600,
    });
    expect(computeTargetSize(3200, 3200)).toEqual({
      width: 1600,
      height: 1600,
    });
  });

  it('nunca amplia imagem menor que o limite', () => {
    expect(computeTargetSize(800, 600)).toEqual({ width: 800, height: 600 });
    expect(computeTargetSize(1600, 900)).toEqual({ width: 1600, height: 900 });
  });

  it('respeita limite customizado e arredonda sem zerar lado', () => {
    expect(computeTargetSize(1000, 500, 400)).toEqual({
      width: 400,
      height: 200,
    });
    expect(computeTargetSize(10000, 10)).toEqual({ width: 1600, height: 2 });
  });
});

describe('shouldSkipCompression', () => {
  it('pula imagem pequena dentro do limite de dimensões', () => {
    expect(
      shouldSkipCompression({
        type: 'image/jpeg',
        size: 120 * 1024,
        width: 1200,
        height: 900,
      }),
    ).toBe(true);
  });

  it('comprime imagem pequena mas com dimensões enormes', () => {
    expect(
      shouldSkipCompression({
        type: 'image/png',
        size: 100 * 1024,
        width: 6000,
        height: 4000,
      }),
    ).toBe(false);
  });

  it('comprime imagem pesada mesmo dentro do limite de dimensões', () => {
    expect(
      shouldSkipCompression({
        type: 'image/jpeg',
        size: SKIP_COMPRESSION_MAX_BYTES + 1,
        width: 1600,
        height: 1200,
      }),
    ).toBe(false);
  });

  it('nunca reencoda GIF, SVG ou não-imagem', () => {
    const huge = { size: 9 * 1024 * 1024, width: 4000, height: 4000 };
    expect(shouldSkipCompression({ type: 'image/gif', ...huge })).toBe(true);
    expect(shouldSkipCompression({ type: 'image/svg+xml', ...huge })).toBe(
      true,
    );
    expect(shouldSkipCompression({ type: 'application/pdf', ...huge })).toBe(
      true,
    );
  });
});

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

/** Canvas falso: registra dimensões/exportações e devolve blobs controlados. */
function mockCanvas(exported: (type: string) => Blob | null) {
  const drawImage = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage,
    fillRect: vi.fn(),
    fillStyle: '',
    globalCompositeOperation: 'source-over',
  } as never);
  const toBlob = vi.fn(function (
    this: HTMLCanvasElement,
    callback: BlobCallback,
    type?: string,
  ) {
    callback(exported(type ?? 'image/png'));
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(
    toBlob as never,
  );
  return { drawImage, toBlob };
}

describe('compressImage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('devolve GIF animado como está, sem decodificar', async () => {
    const decode = mockDecodedSize(4000, 4000);
    const gif = makeFile('animado.gif', 'image/gif', 5 * 1024 * 1024);
    await expect(compressImage(gif)).resolves.toBe(gif);
    expect(decode).not.toHaveBeenCalled();
  });

  it('devolve imagem já otimizada como está', async () => {
    mockDecodedSize(1200, 900);
    const small = makeFile('foto.jpg', 'image/jpeg', 150 * 1024);
    await expect(compressImage(small)).resolves.toBe(small);
  });

  it('redimensiona foto grande para 1600px e exporta WebP q0.82', async () => {
    mockDecodedSize(4000, 3000);
    const { toBlob } = mockCanvas(
      (type) => new Blob([new Uint8Array(200 * 1024)], { type }),
    );
    const photo = makeFile('IMG_0001.jpg', 'image/jpeg', 5 * 1024 * 1024);

    const result = await compressImage(photo);

    expect(result).not.toBe(photo);
    expect(result.name).toBe('IMG_0001.webp');
    expect(result.type).toBe('image/webp');
    expect(result.size).toBe(200 * 1024);
    const canvas = toBlob.mock.contexts[0] as HTMLCanvasElement;
    expect(canvas.width).toBe(1600);
    expect(canvas.height).toBe(1200);
    expect(toBlob).toHaveBeenCalledWith(
      expect.any(Function),
      'image/webp',
      0.82,
    );
  });

  it('sem WebP no navegador, foto JPEG cai para JPEG', async () => {
    mockDecodedSize(4000, 3000);
    // Safari antigo ignora o tipo pedido e exporta PNG.
    mockCanvas((type) =>
      type === 'image/webp'
        ? new Blob([new Uint8Array(10)], { type: 'image/png' })
        : new Blob([new Uint8Array(180 * 1024)], { type }),
    );
    const photo = makeFile('foto.jpg', 'image/jpeg', 5 * 1024 * 1024);

    const result = await compressImage(photo);
    expect(result.name).toBe('foto.jpg');
    expect(result.type).toBe('image/jpeg');
  });

  it('sem WebP, PNG mantém PNG para preservar transparência', async () => {
    mockDecodedSize(4000, 3000);
    mockCanvas((type) =>
      type === 'image/webp'
        ? new Blob([new Uint8Array(10)], { type: 'image/png' })
        : new Blob([new Uint8Array(180 * 1024)], { type }),
    );
    const png = makeFile('arte.png', 'image/png', 5 * 1024 * 1024);

    const result = await compressImage(png);
    expect(result.name).toBe('arte.png');
    expect(result.type).toBe('image/png');
  });

  it('não troca por arquivo maior quando não há redução de dimensão', async () => {
    mockDecodedSize(800, 600);
    mockCanvas((type) => new Blob([new Uint8Array(500 * 1024)], { type }));
    const file = makeFile('foto.jpg', 'image/jpeg', 400 * 1024);
    await expect(compressImage(file)).resolves.toBe(file);
  });

  it('falha de decodificação devolve o arquivo original', async () => {
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => {
        throw new Error('decode falhou');
      }),
    );
    const file = makeFile('foto.jpg', 'image/jpeg', 5 * 1024 * 1024);
    await expect(compressImage(file)).resolves.toBe(file);
  });
});

describe('compressImage com tamanho de exibição (comentário)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('redimensiona para 800px quando o display é o do comentário', async () => {
    mockDecodedSize(4000, 3000);
    const { toBlob } = mockCanvas(
      (type) => new Blob([new Uint8Array(90 * 1024)], { type }),
    );
    const photo = makeFile('IMG_0002.jpg', 'image/jpeg', 5 * 1024 * 1024);

    const result = await compressImage(photo, {
      maxDimension: 800,
      skipMaxBytes: 150 * 1024,
    });

    expect(result.type).toBe('image/webp');
    const canvas = toBlob.mock.contexts[0] as HTMLCanvasElement;
    expect(canvas.width).toBe(800);
    expect(canvas.height).toBe(600);
  });

  it('imagem dentro do display do comentário e leve sobe como está', async () => {
    mockDecodedSize(720, 540);
    const small = makeFile('foto.jpg', 'image/jpeg', 120 * 1024);
    await expect(
      compressImage(small, { maxDimension: 800, skipMaxBytes: 150 * 1024 }),
    ).resolves.toBe(small);
  });

  it('GIF acima do peso permitido é rejeitado sem reencodar', async () => {
    const { assertGifWithinLimits } = await import('./image-compression');
    const gif = makeFile('pesado.gif', 'image/gif', 6 * 1024 * 1024);
    await expect(assertGifWithinLimits(gif)).rejects.toThrow(/5MB/);
  });

  it('GIF com dimensão acima do limite é rejeitado', async () => {
    const { assertGifWithinLimits } = await import('./image-compression');
    mockDecodedSize(2400, 1200);
    const gif = makeFile('grande.gif', 'image/gif', 1024 * 1024);
    await expect(assertGifWithinLimits(gif)).rejects.toThrow(/1600px/);
  });
});
