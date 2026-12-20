/**
 * Variantes responsivas de imagem hospedada no Cloudinary.
 *
 * A URL entregue pelo back já traz a transformação padrão
 * (`f_auto,q_auto,w_1600,c_limit`). Para o navegador baixar só o
 * tamanho que vai exibir — miniatura leve no card, arquivo grande e
 * nítido no hero/modal em tela retina — geramos o `srcSet` trocando
 * apenas a largura (e a qualidade automática boa) na mesma URL.
 * URL de outro provedor/externa volta sem srcSet: o `src` original
 * continua valendo, sem custo nem quebra.
 */
export function cloudinaryVariant(url: string, width: number): string {
  const marker = "/image/upload/";
  const index = url.indexOf(marker);
  if (!url.includes("res.cloudinary.com") || index < 0) return url;
  const head = url.slice(0, index + marker.length);
  const tail = url.slice(index + marker.length);
  const transformation = `f_auto,q_auto:good,w_${width},c_limit`;
  // Primeiro segmento é transformação quando tem parâmetros com
  // underscore (f_auto, w_1600...) e não é a versão (v123...).
  const [first, ...rest] = tail.split("/");
  const hasTransformation =
    rest.length > 0 && /^[a-z]+_[^/]+(,[a-z]+_[^/]+)*$/.test(first);
  return hasTransformation
    ? `${head}${transformation}/${rest.join("/")}`
    : `${head}${transformation}/${tail}`;
}

export function imageSrcSet(
  url: string | null | undefined,
  widths: number[],
): string | undefined {
  if (!url || !url.includes("res.cloudinary.com")) return undefined;
  const unique = [...new Set(widths)].sort((a, b) => a - b);
  return unique
    .map((width) => `${cloudinaryVariant(url, width)} ${width}w`)
    .join(", ");
}
