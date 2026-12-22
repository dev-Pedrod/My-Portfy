/**
 * Compressão de imagem no cliente antes do upload de publicação.
 *
 * Fotos de celular chegam com vários MB e milhares de pixels, mas a
 * publicação é exibida em no máximo ~1600px. Redimensionar/reencodar
 * aqui economiza banda do usuário e armazenamento, sem perda visível.
 *
 * Regras:
 * - imagem já pequena e dentro do limite (< ~300KB e ≤1600px) sobe
 *   como está, sem reencodar;
 * - GIF (possivelmente animado) e SVG (vetor) sobem como estão —
 *   canvas destruiria a animação/escala;
 * - o restante é redimensionado para no máximo 1600px no maior lado
 *   (nunca amplia) e exportado em WebP qualidade 0.82, que preserva
 *   transparência; sem suporte a WebP no navegador, cai para JPEG
 *   (ou PNG, quando a origem é PNG, para não perder o canal alpha);
 * - qualquer falha (decodificação, canvas, exportação) devolve o
 *   arquivo original: comprimir é otimização, nunca pode impedir a
 *   publicação.
 */

export const MAX_IMAGE_DIMENSION = 1600;
export const SKIP_COMPRESSION_MAX_BYTES = 300 * 1024;
export const IMAGE_QUALITY = 0.82;

/** Tamanho alvo mantendo a proporção, sem nunca ampliar. */
export function computeTargetSize(
  width: number,
  height: number,
  max: number = MAX_IMAGE_DIMENSION,
): { width: number; height: number } {
  if (width <= 0 || height <= 0 || max <= 0) {
    return { width, height };
  }
  const scale = Math.min(1, max / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export type ImageInfo = {
  type: string;
  size: number;
  width: number;
  height: number;
};

/**
 * Decisão pura de pular a compressão: arquivo já otimizado (pequeno e
 * dentro do limite de dimensões) ou formato que canvas degradaria
 * (GIF animado, SVG). Formatos não-imagem também não são tocados.
 */
export type CompressOptions = {
  /** Maior lado permitido (px). Padrão: exibição de publicação. */
  maxDimension?: number;
  /** Abaixo disso (e dentro da dimensão) não reencoda. */
  skipMaxBytes?: number;
  /** Qualidade WebP/JPEG (0-1). Protagonista pede mais que miniatura. */
  quality?: number;
};

/**
 * Presets por uso: imagem protagonista (hero, card, post) sobe maior
 * e com qualidade alta para tela retina; miniatura economiza banda.
 * A entrega usa variantes responsivas, então o arquivo maior só é
 * baixado por quem realmente exibe grande.
 */
export const IMAGE_PRESETS = {
  hero: { maxDimension: 2048, quality: 0.92, skipMaxBytes: 900 * 1024 },
  card: { maxDimension: 1600, quality: 0.9, skipMaxBytes: 700 * 1024 },
  post: { maxDimension: 2048, quality: 0.92, skipMaxBytes: 900 * 1024 },
  thumbnail: { maxDimension: 612, quality: 0.85, skipMaxBytes: 300 * 1024 },
} as const satisfies Record<string, CompressOptions>;

export function shouldSkipCompression(
  info: ImageInfo,
  options: CompressOptions = {},
): boolean {
  const type = info.type.toLowerCase();
  if (!type.startsWith('image/')) return true;
  if (type === 'image/gif' || type === 'image/svg+xml') return true;
  return (
    info.size <= (options.skipMaxBytes ?? SKIP_COMPRESSION_MAX_BYTES) &&
    Math.max(info.width, info.height) <=
      (options.maxDimension ?? MAX_IMAGE_DIMENSION)
  );
}

export const GIF_MAX_BYTES = 5 * 1024 * 1024;
export const GIF_MAX_DIMENSION = 1600;

/**
 * GIF animado não pode ser redimensionado no cliente sem perder a
 * animação; em vez disso, rejeita o que passa de peso/dimensões
 * razoáveis para exibição, com mensagem clara para o usuário.
 */
export async function assertGifWithinLimits(file: File): Promise<void> {
  if (file.type.toLowerCase() !== 'image/gif') return;
  if (file.size > GIF_MAX_BYTES) {
    throw new Error('O GIF deve ter no máximo 5MB.');
  }
  let decoded: DecodedImage | undefined;
  try {
    decoded = await decodeImage(file);
    if (Math.max(decoded.width, decoded.height) > GIF_MAX_DIMENSION) {
      throw new Error(
        `O GIF deve ter no máximo ${GIF_MAX_DIMENSION}px no maior lado.`,
      );
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('O GIF'))
      throw error;
    // Sem conseguir decodificar, o back valida o arquivo.
  } finally {
    decoded?.cleanup();
  }
}

type DecodedImage = {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
};

async function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === 'function') {
    // "from-image" respeita a orientação EXIF de fotos de celular.
    const bitmap = await createImageBitmap(file, {
      imageOrientation: 'from-image',
    }).catch(() => createImageBitmap(file));
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      cleanup: () => bitmap.close(),
    };
  }

  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('Falha ao decodificar imagem.'));
      image.src = url;
    });
    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      cleanup: () => URL.revokeObjectURL(url),
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

function renamedFile(file: File, blob: Blob): File {
  const extension =
    blob.type === 'image/webp'
      ? 'webp'
      : blob.type === 'image/png'
        ? 'png'
        : 'jpg';
  const base = file.name.replace(/\.[^.]+$/, '') || 'imagem';
  return new File([blob], `${base}.${extension}`, {
    type: blob.type,
    lastModified: Date.now(),
  });
}

/**
 * Devolve a versão comprimida do arquivo, ou o próprio arquivo quando
 * ele já está otimizado / não deve ser reencodado / algo falha.
 */
export async function compressImage(
  file: File,
  options: CompressOptions = {},
): Promise<File> {
  const type = file.type.toLowerCase();
  // Sem decodificar: GIF animado, SVG e não-imagens sobem como estão.
  if (
    !type.startsWith('image/') ||
    type === 'image/gif' ||
    type === 'image/svg+xml'
  ) {
    return file;
  }

  let decoded: DecodedImage | undefined;
  try {
    decoded = await decodeImage(file);
    if (
      shouldSkipCompression(
        {
          type,
          size: file.size,
          width: decoded.width,
          height: decoded.height,
        },
        options,
      )
    ) {
      return file;
    }

    const target = computeTargetSize(
      decoded.width,
      decoded.height,
      options.maxDimension ?? MAX_IMAGE_DIMENSION,
    );
    const canvas = document.createElement('canvas');
    canvas.width = target.width;
    canvas.height = target.height;
    const context = canvas.getContext('2d');
    if (!context) {
      return file;
    }
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(decoded.source, 0, 0, target.width, target.height);

    const quality = options.quality ?? IMAGE_QUALITY;
    let blob = await canvasToBlob(canvas, 'image/webp', quality);
    if (!blob || blob.type !== 'image/webp') {
      // Navegador sem exportação WebP (ex.: Safari antigo): JPEG para
      // fotos; PNG quando a origem é PNG, para manter a transparência.
      if (type === 'image/png') {
        blob = await canvasToBlob(canvas, 'image/png', quality);
      } else {
        // Fundo branco atrás da imagem: JPEG não tem alpha e a
        // transparência viraria preto sem ele.
        context.globalCompositeOperation = 'destination-over';
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, target.width, target.height);
        blob = await canvasToBlob(canvas, 'image/jpeg', quality);
      }
    }
    if (!blob) {
      return file;
    }

    const resized =
      target.width !== decoded.width || target.height !== decoded.height;
    // Reencodar sem reduzir dimensão nem bytes só piora o upload.
    if (!resized && blob.size >= file.size) {
      return file;
    }
    return renamedFile(file, blob);
  } catch {
    return file;
  } finally {
    decoded?.cleanup();
  }
}
