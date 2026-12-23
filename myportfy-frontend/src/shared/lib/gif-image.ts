/**
 * Limites do GIF em uploads que guardam o arquivo original
 * (comentários e, na #559, publicações).
 *
 * GIF animado não pode ser redimensionado sem perder a animação;
 * em vez disso, rejeita o que passa de peso/dimensões razoáveis
 * para exibição, com mensagem clara para o usuário. Os mesmos
 * limites valem no servidor.
 */
export const GIF_MAX_BYTES = 5 * 1024 * 1024;
export const GIF_MAX_DIMENSION = 1600;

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
      width: image.naturalWidth,
      height: image.naturalHeight,
      cleanup: () => URL.revokeObjectURL(url),
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}
