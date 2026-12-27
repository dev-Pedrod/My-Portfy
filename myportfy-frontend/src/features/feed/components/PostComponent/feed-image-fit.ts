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
