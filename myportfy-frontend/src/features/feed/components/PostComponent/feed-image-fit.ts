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
