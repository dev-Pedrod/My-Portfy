/**
 * Validação local de emoji de reação (#854): o mesmo critério do
 * back (`ReactionEmoji`, #855) no que o cliente consegue conferir —
 * exatamente 1 grafema (segmentação UAX #29 via `Intl.Segmenter`),
 * com cara de emoji (pictográfico estendido, par de indicadores
 * regionais ou tecla com cerquilha) e teto de 32 bytes em UTF-8.
 * É o cinto para qualquer caminho de entrada: quem decide é o back,
 * mas emoji inválido nem entra na fila — o feedback é imediato e a
 * fila nunca carrega lixo para o lote descartar em silêncio.
 */

const MAX_UTF8_BYTES = 32;
const KEYCAP = /^[#*0-9]\uFE0F?\u20E3$/;
const REGIONAL_PAIR = /^[\u{1F1E6}-\u{1F1FF}]{2}$/u;
const PICTOGRAPHIC = /\p{Extended_Pictographic}/u;

const segmenter =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter('pt', { granularity: 'grapheme' })
    : null;

export function countGraphemes(value: string): number {
  if (!segmenter) return [...value].length;
  let count = 0;
  for (const _segment of segmenter.segment(value)) count += 1;
  return count;
}

export function isValidReactionEmoji(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0) return false;
  if (new TextEncoder().encode(value).length > MAX_UTF8_BYTES) return false;
  // Sem o segmentador (ambiente muito antigo), a palavra final é do
  // back: a checagem local se limita ao formato pictográfico.
  if (segmenter && countGraphemes(value) !== 1) return false;
  return (
    PICTOGRAPHIC.test(value) || KEYCAP.test(value) || REGIONAL_PAIR.test(value)
  );
}
