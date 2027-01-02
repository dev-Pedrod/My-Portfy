import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { burnAttachEdit } from './burn';
import { DEFAULT_EDIT, type AttachEdit } from './model';

/**
 * Regressão da #1167: no iPhone/Safari a foto queimada perdia
 * o filtro e os ajustes, porque a queima aplicava a cor via
 * ctx.filter, que o WebKit não implementa (a atribuição é
 * ignorada em silêncio); a geometria, feita por transformações
 * do canvas, gravava normal. O Chromium do CI implementa
 * ctx.filter, então quem guarda a correção é este teste: ele
 * roda a queima de verdade (burnAttachEdit) sobre um canvas
 * falso em memória cujo `filter` é uma propriedade inerte,
 * igual ao Safari, e confere os PIXELS da saída.
 */

type PixelStore = {
  width: number;
  height: number;
  data: Uint8ClampedArray;
};

const newStore = (width: number, height: number): PixelStore => ({
  width,
  height,
  data: new Uint8ClampedArray(Math.max(0, width * height * 4)),
});

const stores = new WeakMap<HTMLCanvasElement, PixelStore>();

/** Store do canvas, recriada quando as dimensões mudam (como no canvas real). */
function storeOf(canvas: HTMLCanvasElement): PixelStore {
  let store = stores.get(canvas);
  if (
    !store ||
    store.width !== canvas.width ||
    store.height !== canvas.height
  ) {
    store = newStore(canvas.width, canvas.height);
    stores.set(canvas, store);
  }
  return store;
}

const imageSources = new Map<string, PixelStore>();

class FakeImage {
  onload: (() => void) | null = null;
  onerror: ((error: unknown) => void) | null = null;
  crossOrigin: string | null = null;
  naturalWidth = 0;
  naturalHeight = 0;
  store: PixelStore = newStore(0, 0);
  private srcValue = '';

  get src(): string {
    return this.srcValue;
  }

  set src(value: string) {
    this.srcValue = value;
    const store = imageSources.get(value);
    queueMicrotask(() => {
      if (!store) {
        this.onerror?.(new Error('not-found'));
        return;
      }
      this.store = store;
      this.naturalWidth = store.width;
      this.naturalHeight = store.height;
      this.onload?.();
    });
  }
}

/**
 * Contexto 2D falso: guarda os pixels em memória e rasteriza o
 * drawImage pela matriz de transformação corrente (amostragem
 * pelo vizinho mais próximo; rotações de múltiplos de 90° são
 * exatas). A propriedade `filter` existe mas não faz nada, que
 * é o comportamento do Safari.
 */
class FakeContext2D {
  filter = '';
  private matrix = [1, 0, 0, 1, 0, 0];

  constructor(private readonly canvas: HTMLCanvasElement) {}

  translate(x: number, y: number): void {
    const [a, b, c, d, e, f] = this.matrix;
    this.matrix = [a, b, c, d, e + a * x + c * y, f + b * x + d * y];
  }

  rotate(radians: number): void {
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    const [a, b, c, d, e, f] = this.matrix;
    this.matrix = [
      a * cos + c * sin,
      b * cos + d * sin,
      -a * sin + c * cos,
      -b * sin + d * cos,
      e,
      f,
    ];
  }

  drawImage(source: FakeImage | HTMLCanvasElement, ...args: number[]): void {
    const src = source instanceof FakeImage ? source.store : storeOf(source);
    let sx = 0;
    let sy = 0;
    let sw = src.width;
    let sh = src.height;
    let dx = 0;
    let dy = 0;
    let dw = src.width;
    let dh = src.height;
    if (args.length === 2) {
      [dx, dy] = args;
    } else if (args.length === 8) {
      [sx, sy, sw, sh, dx, dy, dw, dh] = args;
    }
    const dst = storeOf(this.canvas);
    const [a, b, c, d, e, f] = this.matrix;
    const det = a * d - b * c;
    if (det === 0) return;
    for (let y = 0; y < dst.height; y++) {
      for (let x = 0; x < dst.width; x++) {
        const px = x + 0.5;
        const py = y + 0.5;
        const ux = (d * (px - e) - c * (py - f)) / det;
        const uy = (-b * (px - e) + a * (py - f)) / det;
        if (ux < dx || ux >= dx + dw || uy < dy || uy >= dy + dh) continue;
        const srcX = Math.floor(sx + ((ux - dx) / dw) * sw);
        const srcY = Math.floor(sy + ((uy - dy) / dh) * sh);
        if (srcX < 0 || srcY < 0 || srcX >= src.width || srcY >= src.height) {
          continue;
        }
        const si = (srcY * src.width + srcX) * 4;
        const di = (y * dst.width + x) * 4;
        dst.data[di] = src.data[si];
        dst.data[di + 1] = src.data[si + 1];
        dst.data[di + 2] = src.data[si + 2];
        dst.data[di + 3] = src.data[si + 3];
      }
    }
  }

  getImageData(x: number, y: number, width: number, height: number) {
    const store = storeOf(this.canvas);
    const data = new Uint8ClampedArray(width * height * 4);
    for (let row = 0; row < height; row++) {
      const start = ((y + row) * store.width + x) * 4;
      data.set(store.data.subarray(start, start + width * 4), row * width * 4);
    }
    return { data, width, height };
  }

  putImageData(
    imageData: { data: Uint8ClampedArray; width: number; height: number },
    x: number,
    y: number,
  ): void {
    const store = storeOf(this.canvas);
    for (let row = 0; row < imageData.height; row++) {
      const start = ((y + row) * store.width + x) * 4;
      store.data.set(
        imageData.data.subarray(
          row * imageData.width * 4,
          (row + 1) * imageData.width * 4,
        ),
        start,
      );
    }
  }
}

const createdCanvases: HTMLCanvasElement[] = [];
const realCreateElement = document.createElement.bind(document);
const originalGetContext = HTMLCanvasElement.prototype.getContext;
const originalToBlob = HTMLCanvasElement.prototype.toBlob;

beforeEach(() => {
  createdCanvases.length = 0;
  imageSources.clear();
  vi.spyOn(document, 'createElement').mockImplementation(((
    tagName: string,
    options?: ElementCreationOptions,
  ) => {
    const element = realCreateElement(
      tagName as keyof HTMLElementTagNameMap,
      options,
    );
    if (tagName === 'canvas') {
      createdCanvases.push(element as HTMLCanvasElement);
    }
    return element;
  }) as typeof document.createElement);
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement) {
    return new FakeContext2D(this);
  } as unknown as typeof HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.toBlob = function (
    this: HTMLCanvasElement,
    callback: BlobCallback,
  ) {
    callback(new Blob([new Uint8Array(storeOf(this).data)]));
  } as typeof HTMLCanvasElement.prototype.toBlob;
  vi.stubGlobal('Image', FakeImage);
});

afterEach(() => {
  HTMLCanvasElement.prototype.getContext = originalGetContext;
  HTMLCanvasElement.prototype.toBlob = originalToBlob;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const edit = (partial: Partial<AttachEdit>): AttachEdit => ({
  ...DEFAULT_EDIT,
  ...partial,
});

function registerPhoto(
  url: string,
  width: number,
  height: number,
  pixels: number[],
): void {
  const store = newStore(width, height);
  store.data.set(pixels);
  imageSources.set(url, store);
}

async function burn(url: string, anEdit: AttachEdit): Promise<PixelStore> {
  const result = await burnAttachEdit(url, anEdit, 'foto.jpg', false);
  expect(result).not.toBeNull();
  return storeOf(createdCanvases[createdCanvases.length - 1]);
}

describe('burnAttachEdit sem ctx.filter (#1167)', () => {
  it('P&B: os pixels saem em cinza (R = G = B) mesmo sem ctx.filter', async () => {
    registerPhoto('blob:foto', 2, 1, [200, 100, 50, 255, 30, 60, 90, 255]);
    const out = await burn('blob:foto', edit({ filter: 'bw' }));
    expect(out.width).toBe(2);
    expect(out.height).toBe(1);
    expect(Array.from(out.data)).toEqual([118, 118, 118, 255, 56, 56, 56, 255]);
  });

  it('Ajustes: brilho -50 escurece o pixel conhecido pela metade', async () => {
    registerPhoto('blob:foto', 1, 1, [200, 100, 50, 255]);
    const out = await burn('blob:foto', edit({ brightness: -50 }));
    expect(Array.from(out.data)).toEqual([100, 50, 25, 255]);
  });

  it('Quente: o cinza neutro ganha vermelho e perde azul, como o preset define', async () => {
    registerPhoto('blob:foto', 1, 1, [128, 128, 128, 255]);
    const out = await burn('blob:foto', edit({ filter: 'warm' }));
    const [r, g, b] = Array.from(out.data);
    // sepia(0.38) saturate(1.25) hue-rotate(-10deg) sobre 128: (150, 137, 123).
    expect(Math.abs(r - 150)).toBeLessThanOrEqual(2);
    expect(Math.abs(g - 137)).toBeLessThanOrEqual(2);
    expect(Math.abs(b - 123)).toBeLessThanOrEqual(2);
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
  });

  it('Rotação de 180° continua gravando, e o P&B grava junto', async () => {
    registerPhoto('blob:foto', 2, 1, [255, 0, 0, 255, 0, 0, 255, 255]);
    const out = await burn('blob:foto', edit({ rotation: 180, filter: 'bw' }));
    // Posições trocadas pela rotação; luminâncias: azul 18, vermelho 54.
    expect(Array.from(out.data)).toEqual([18, 18, 18, 255, 54, 54, 54, 255]);
  });

  it('Sem edição de cor, a geometria anda e os pixels passam intactos', async () => {
    registerPhoto('blob:foto', 2, 1, [10, 20, 30, 255, 250, 240, 230, 255]);
    const out = await burn('blob:foto', edit({ zoom: 2 }));
    // Zoom 2 no centro de uma foto 2x1 recorta 1x0.5 em volta do
    // centro: a saída é 1x1 com o pixel da direita, sem tocar a cor.
    expect(out.width).toBe(1);
    expect(out.height).toBe(1);
    expect(Array.from(out.data)).toEqual([250, 240, 230, 255]);
  });
});
