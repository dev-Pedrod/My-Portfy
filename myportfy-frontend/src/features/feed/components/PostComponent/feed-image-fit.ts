/**
 * Regra híbrida da foto do feed (#857, correção da #829): a moldura
 * é sempre o quadrado 1:1, mas o encaixe depende da proporção
 * (largura/altura) da foto. A partir de 4:5 (0,8) a foto sai
 * INTEIRA (contain) sobre o fundo limpo da moldura — o recorte
 * central cortava as bordas de prints e screenshots. Mais alta
 * que 4:5 (ex.: 9:16), continua em cover, recortada no centro,
 * como a #829 fez para todo mundo. A foto quadrada cai no
 * contain, mas preenche a moldura do mesmo jeito: a exibição é
 * idêntica nos dois modos.
 */
export const FEED_WHOLE_MIN_RATIO = 0.8;

export type FeedImageFit = 'cover' | 'contain';

/**
 * Encaixe de uma foto do feed a partir da proporção dela. A API
 * não expõe as dimensões da foto, então a proporção é medida das
 * dimensões naturais quando a imagem carrega (o mesmo sinal que o
 * detalhe usa para a moldura da galeria); sem medida — imagem
 * ainda carregando ou que falhou — vale o cover de hoje.
 */
export const feedImageFit = (ratio: number | null | undefined): FeedImageFit =>
  ratio != null && ratio >= FEED_WHOLE_MIN_RATIO ? 'contain' : 'cover';

/**
 * Desdobramento DESKTOP da regra híbrida (#924): no PC a moldura
 * quadrada cresce com a coluna (~622px) e a foto larga inteira
 * (16:9, ~350px) deixava ~136px de faixa em cima e embaixo —
 * no celular a moldura é estreita e as faixas são proporcionais,
 * por isso a mudança é só do desktop (ordem expressa do João:
 * "APENAS NO PC, NAO AFETE O CELULAR"). Acima do corte de 821px
 * (o mesmo corte que tira a capa do full-bleed do celular, nos
 * estilos do card), a moldura da foto que sai INTEIRA (ramo
 * contain) abraça a proporção dela: altura = largura da coluna
 * × (altura/largura), com teto de 85vh — acima do teto ela volta
 * a conter com as faixas mínimas inevitáveis, como o detalhe da
 * #784. Devolve a proporção que a moldura deve assumir, ou null
 * quando a moldura segue o quadrado de hoje: foto do ramo cover
 * (retrato extremo), foto quadrada (a proporção 1 já é o próprio
 * quadrado — e sem o teto novo, para a quadrada não mudar em
 * viewport baixa) e foto ainda sem medida.
 */
export const feedDesktopFrameRatio = (
  ratio: number | null | undefined,
): number | null =>
  ratio != null && ratio !== 1 && feedImageFit(ratio) === 'contain'
    ? ratio
    : null;

/**
 * Generalização da #924 para TODAS as telas (proposta de
 * 2026-12-28, do João, com prints do próprio feed no celular):
 * o quadrado 1:1 é só o tamanho MÁXIMO que a foto pode ocupar —
 * se a foto cabe inteira nele (o ramo contain da #857), a
 * moldura abraça o tamanho exato dela, sem faixa nenhuma, no
 * celular também. Paisagem: a moldura assume a proporção da foto
 * na largura da coluna. Retrato que cabe (4:5 a 1:1): no PC a
 * moldura assume a proporção na ALTURA do quadrado e fica mais
 * estreita que a coluna, centrada; no celular ela ocupa a
 * largura toda e a altura segue a proporção — o estreitamento
 * no celular colava a moldura na esquerda, porque a media do
 * full-bleed (#673) anulava a margem automática da centragem
 * (#1176). Retrato extremo (cover) e foto quadrada seguem como
 * hoje: null.
 */
export const feedFrameRatio = (
  ratio: number | null | undefined,
): number | null =>
  ratio != null && ratio !== 1 && feedImageFit(ratio) === 'contain'
    ? ratio
    : null;

/**
 * Abraço do CARROSSEL (proposta de 2026-12-28): a moldura é uma
 * só por post, então ela só abraça quando TODAS as fotos cabem
 * inteiras no quadrado (todas no ramo contain da #857, já
 * medidas). A altura da moldura é a da foto que precisa de mais
 * altura cabendo na largura da coluna — retrato que cabe pede a
 * altura inteira do quadrado — e cada foto sai inteira dentro
 * dela: fotos com a mesma proporção ficam sem faixa nenhuma;
 * proporções diferentes no mesmo carrossel deixam a faixa mínima
 * da diferença, centrada. Se alguma foto é retrato extremo
 * (cover) ou ainda não foi medida, null: vale o comportamento de
 * hoje (quadrado; no desktop, o abraço da primeira foto da #924).
 */
export const feedCarouselFrameRatio = (
  ratios: Array<number | null | undefined>,
): number | null => {
  if (ratios.length === 0) return null;
  if (ratios.some((ratio) => ratio == null)) return null;
  if (ratios.some((ratio) => feedImageFit(ratio) !== 'contain')) return null;
  const tallest = Math.max(
    ...ratios.map((ratio) => Math.min(1, 1 / (ratio as number))),
  );
  const frame = 1 / tallest;
  return frame === 1 ? null : frame;
};
