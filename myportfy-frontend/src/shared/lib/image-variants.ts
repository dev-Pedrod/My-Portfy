/**
 * Variantes responsivas de imagem hospedada no Cloudinary.
 *
 * A URL salva pelo back traz só `f_auto,q_auto:best` (o original, sem
 * teto de largura). A entrega é por contexto (#523): cada exibição
 * pede a derivada do seu tamanho — miniatura leve no card/avatar,
 * arquivo grande e nítido na visualização cheia — gerando o `srcSet`
 * ou a variante avulsa a partir da mesma URL.
 * URL de outro provedor/externa volta sem srcSet: o `src` original
 * continua valendo, sem custo nem quebra.
 */
function withTransformation(url: string, transformation: string): string {
  const marker = '/image/upload/';
  const index = url.indexOf(marker);
  if (!url.includes('res.cloudinary.com') || index < 0) return url;
  const head = url.slice(0, index + marker.length);
  const tail = url.slice(index + marker.length);
  // Primeiro segmento é transformação quando tem parâmetros com
  // underscore (f_auto, w_1600...) e não é a versão (v123...).
  const [first, ...rest] = tail.split('/');
  const hasTransformation =
    rest.length > 0 && /^[a-z]+_[^/]+(,[a-z]+_[^/]+)*$/.test(first);
  return hasTransformation
    ? `${head}${transformation}/${rest.join('/')}`
    : `${head}${transformation}/${tail}`;
}

export function cloudinaryVariant(
  url: string,
  width: number,
  quality: 'good' | 'best' = 'good',
): string {
  return withTransformation(url, `f_auto,q_auto:${quality},w_${width},c_limit`);
}

/**
 * Derivada quadrada (1:1) para o feed: o provedor já entrega a foto
 * recortada no centro em `c_fill` no tamanho de exibição (teto de
 * 1080px), em vez de baixar a foto alta inteira para o CSS cortar.
 * O detalhe não usa: lá a foto sai inteira, sem recorte.
 */
export function cloudinarySquareVariant(
  url: string,
  size: number,
  quality: 'good' | 'best' = 'good',
): string {
  return withTransformation(
    url,
    `f_auto,q_auto:${quality},w_${size},h_${size},c_fill`,
  );
}

export function imageSquareSrcSet(
  url: string | null | undefined,
  sizes: number[],
  quality: 'good' | 'best' = 'good',
): string | undefined {
  if (!url || !url.includes('res.cloudinary.com')) return undefined;
  const unique = [...new Set(sizes)].sort((a, b) => a - b);
  return unique
    .map((size) => `${cloudinarySquareVariant(url, size, quality)} ${size}w`)
    .join(', ');
}

export function imageSrcSet(
  url: string | null | undefined,
  widths: number[],
  quality: 'good' | 'best' = 'good',
): string | undefined {
  if (!url || !url.includes('res.cloudinary.com')) return undefined;
  const unique = [...new Set(widths)].sort((a, b) => a - b);
  return unique
    .map((width) => `${cloudinaryVariant(url, width, quality)} ${width}w`)
    .join(', ');
}
