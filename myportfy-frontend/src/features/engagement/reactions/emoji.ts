/**
 * Validação local de emoji de reação (#854): o mesmo critério do
 * back (`ReactionEmoji`, #855) no que o cliente consegue conferir —
 * exatamente 1 grafema (segmentação UAX #29 via `Intl.Segmenter`),
 * com cara de emoji (pictográfico estendido, par de indicadores
 * regionais ou tecla com cerquilha), tom de pele só em base que o
 * admite (`Emoji_Modifier_Base`, #911) e teto de 32 bytes em UTF-8.
 * É o cinto para qualquer caminho de entrada: quem decide é o back,
 * mas emoji inválido nem entra na fila — o feedback é imediato e a
 * fila nunca carrega lixo para o lote descartar em silêncio.
 */

const MAX_UTF8_BYTES = 32;
const KEYCAP = /^[#*0-9]\uFE0F?\u20E3$/;
const REGIONAL_PAIR = /^[\u{1F1E6}-\u{1F1FF}]{2}$/u;
const PICTOGRAPHIC = /\p{Extended_Pictographic}/u;
const EMOJI_MODIFIER = /\p{Emoji_Modifier}/u;
const EMOJI_MODIFIER_BASE = /\p{Emoji_Modifier_Base}/u;
const VS16 = '\uFE0F';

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

/**
 * Tom de pele pendurado (#911): cada modificador precisa pendurar
 * numa base que o admite (`Emoji_Modifier_Base`), com no máximo o
 * VS16 entre os dois — a gramática da unidade do back. Coração,
 * fogo ou copyright com tom não são sequências emoji: sem esta
 * checagem, o front aceitava o que o back descarta no lote.
 */
function hasDanglingSkinTone(value: string): boolean {
  const codePoints = [...value];
  for (let i = 0; i < codePoints.length; i += 1) {
    if (!EMOJI_MODIFIER.test(codePoints[i])) continue;
    let baseIndex = i - 1;
    if (baseIndex >= 0 && codePoints[baseIndex] === VS16) baseIndex -= 1;
    if (baseIndex < 0 || !EMOJI_MODIFIER_BASE.test(codePoints[baseIndex])) {
      return true;
    }
  }
  return false;
}

export function isValidReactionEmoji(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0) return false;
  if (new TextEncoder().encode(value).length > MAX_UTF8_BYTES) return false;
  // Sem o segmentador (ambiente muito antigo), a palavra final é do
  // back: a checagem local se limita ao formato pictográfico.
  if (segmenter && countGraphemes(value) !== 1) return false;
  if (hasDanglingSkinTone(value)) return false;
  return (
    PICTOGRAPHIC.test(value) || KEYCAP.test(value) || REGIONAL_PAIR.test(value)
  );
}
