import {
  applyColorMatrix,
  composeFilter,
  cropRectInPhoto,
  filterMatrixFromCss,
  type AttachEdit,
} from './model';

export type BurnResult = { file: File; dataUrl: string };

const readFileAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

const loadImage = (url: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('image-load'));
    image.src = url;
  });

/**
 * Queima a edição da foto num arquivo novo, no próprio
 * aparelho: gira a foto para um canvas intermediário, recorta a
 * região que a janela mostra e aplica o filtro combinado
 * (preset + ajustes) pixel a pixel, pela matriz de cor
 * equivalente ao texto CSS da prévia. O passe é por pixel
 * porque o ctx.filter do canvas não existe no Safari: lá a
 * atribuição era ignorada em silêncio e a foto saía sem o
 * filtro, só com a geometria (#1167). PNG continua PNG; o
 * resto sai JPEG (qualidade 0,92), como o restante do pipeline
 * de fotos do produto. Se algo falhar (imagem remota sem CORS,
 * canvas indisponível), devolve null e quem chamou mantém o
 * arquivo original.
 */
export async function burnAttachEdit(
  sourceUrl: string,
  edit: AttachEdit,
  baseName: string,
  keepPng: boolean,
): Promise<BurnResult | null> {
  try {
    const image = await loadImage(sourceUrl);
    const nw = image.naturalWidth;
    const nh = image.naturalHeight;
    if (nw === 0 || nh === 0) return null;
    const rotated = edit.rotation % 180 !== 0;
    const ew = rotated ? nh : nw;
    const eh = rotated ? nw : nh;

    // Foto efetiva (já girada) num canvas intermediário.
    const flat = document.createElement('canvas');
    flat.width = ew;
    flat.height = eh;
    const flatContext = flat.getContext('2d');
    if (!flatContext) return null;
    flatContext.translate(ew / 2, eh / 2);
    flatContext.rotate((edit.rotation * Math.PI) / 180);
    flatContext.drawImage(image, -nw / 2, -nh / 2);

    const rect = cropRectInPhoto(nw, nh, edit);
    const outWidth = Math.max(1, Math.round(rect.width));
    const outHeight = Math.max(1, Math.round(rect.height));
    const canvas = document.createElement('canvas');
    canvas.width = outWidth;
    canvas.height = outHeight;
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.drawImage(
      flat,
      rect.x,
      rect.y,
      rect.width,
      rect.height,
      0,
      0,
      outWidth,
      outHeight,
    );
    const filterCss = composeFilter(edit);
    if (filterCss) {
      const matrix = filterMatrixFromCss(filterCss);
      if (!matrix) return null;
      const pixels = context.getImageData(0, 0, outWidth, outHeight);
      applyColorMatrix(pixels.data, matrix);
      context.putImageData(pixels, 0, 0);
    }

    const type = keepPng ? 'image/png' : 'image/jpeg';
    const blob = await new Promise<Blob | null>((resolve) =>
      keepPng
        ? canvas.toBlob(resolve, type)
        : canvas.toBlob(resolve, type, 0.92),
    );
    if (!blob) return null;
    const stem = baseName.replace(/\.[^.]+$/, '');
    const file = new File(
      [blob],
      `${stem}-editada.${keepPng ? 'png' : 'jpg'}`,
      { type },
    );
    return { file, dataUrl: await readFileAsDataUrl(file) };
  } catch {
    return null;
  }
}
