import styled, { css } from 'styled-components';

export const Container = styled.article<{ $wide?: boolean }>`
  ${({ theme, $wide }) => css`
    display: flex;
    flex-direction: column;
    /* Coluna contínua: sem card/sombra por publicação; entre posts,
       uma faixa cinza de 3px separa as publicações. */
    border-bottom: 0.3rem solid ${theme.colors.border};
    background: transparent;
    padding: 2rem 0 0.8rem;
    ${
      $wide &&
      css`
        /* Post aberto em duas colunas no PC (#1109): o artigo vira a
         linha palco + coluna que preenche o modal de tamanho fixo. */
        flex: 1;
        flex-direction: row;
        min-height: 0;
        padding: 0;
        border-bottom: none;
      `
    }
  `}
`;

/**
 * Palco da foto do post aberto no PC (#1109): a área à esquerda do
 * modal, no fundo da página (#FCFCFC no claro; no escuro, o fundo
 * escuro do tema) — é o token `background` nos dois temas. A foto
 * entra inteira no meio dele (PostCover em modo palco).
 */
export const Stage = styled.div`
  ${({ theme }) => css`
    position: relative;
    flex: 1 1 auto;
    min-width: 0;
    min-height: 0;
    background: ${theme.colors.background};
  `}
`;

/**
 * Coluna da conversa do post aberto no PC (#1109): 40rem fixos à
 * direita do palco, com o cabeçalho do autor, o texto, a barra de
 * ações e os comentários (que rolam por dentro, ver PostComments).
 */
export const DetailColumn = styled.div`
  ${({ theme }) => css`
    flex: 0 0 40rem;
    display: flex;
    flex-direction: column;
    min-height: 0;
    padding-top: 1.8rem;
    border-left: 0.1rem solid ${theme.colors.border};
    background: ${theme.colors.surface};
  `}
`;

/**
 * Contêiner da foto única no palco (#1109): preenche o palco e é
 * a referência (container-type: size) das unidades cqw/cqh da
 * moldura que abraça a foto (StageHug, em carousel-styles).
 */
export const StageCover = styled.div`
  container-type: size;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
`;

/** Foto única dentro da StageHug: preenche a moldura, que já tem a proporção dela. */
export const StageImage = styled.img`
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  user-select: none;
  -webkit-user-drag: none;
`;

/**
 * Capa do card. FEED: a moldura é QUADRADA (1:1) na largura
 * da coluna — decisão do dono do produto em 2026-12-25, no padrão
 * dos apps de foto: toda imagem do feed ocupa o mesmo tamanho,
 * qualquer que seja o formato de origem (substitui a metade "feed"
 * da #709, que mostrava a foto contida na proporção natural).
 * Dentro da moldura vale a regra híbrida da #857: foto de 4:5 ou
 * mais larga sai inteira sobre o fundo desta moldura (a cor da
 * própria div do post, `surface`, sólida, sem borrão — para a
 * faixa se fundir ao fundo, sem borda aparente; João, 2026-12-27); retrato mais alto que
 * 4:5 segue em cover, recortado no centro. DESKTOP (#924): só
 * acima de 821px, a moldura da foto que sai inteira abraça a
 * proporção dela (teto de 85vh) em vez do quadrado — no PC a
 * coluna é larga e as faixas do quadrado ficavam enormes; no
 * celular nada muda. DETALHE: não muda —
 * a foto sai inteira em largura cheia, com teto de 85vh, e sem
 * fundo próprio. Na galeria do detalhe a moldura segue a primeira
 * foto (o carrossel passa o aspect-ratio inline); no feed a
 * galeria usa o mesmo quadrado do post de foto única — e, no
 * desktop, o mesmo abraço da #924 pela PRIMEIRA foto, para a
 * altura não pular ao navegar.
 *
 * GENERALIZAÇÃO (proposta de 2026-12-28, do João): o quadrado
 * vira só o tamanho MÁXIMO da moldura, em TODAS as telas. Foto
 * única que cabe inteira nele: a moldura abraça o tamanho exato
 * da foto (paisagem na largura da coluna; retrato que cabe, na
 * altura do quadrado, mais estreita e centrada) — sem faixa
 * nenhuma, no celular também. Carrossel em que TODAS as fotos
 * cabem: a moldura abraça a altura da foto que mais precisa
 * ($frameAll). Fora dessas condições, vale tudo o que está acima.
 */
export const Cover = styled.div<{
  $detail?: boolean;
  $embedded?: boolean;
  $gallery?: boolean;
  $frameRatio?: number;
  $frameAll?: boolean;
  $stage?: boolean;
  /** Proporção da moldura do detalhe (a mesma do aspect-ratio inline). */
  $detailRatio?: number;
}>`
  ${({
    theme,
    $detail,
    $embedded,
    $gallery,
    $frameRatio,
    $frameAll,
    $stage,
    $detailRatio,
  }) => css`
    position: relative;
    overflow: hidden;
    /* A moldura é um contexto de empilhamento próprio (#1156): os
       controles sobre a foto (bolinhas com z-index 6 da #1159, selo
       de visualizações, contador) disputam só entre si, aqui
       dentro. Sem o isolamento, o z-index das bolinhas escapava
       para o contexto da tela e elas pintavam POR CIMA da barra
       superior fixa do post aberto quando a moldura rolava para
       baixo dela — a foto saía de cena e as bolinhas ficavam
       flutuando sobre o título "Publicação". */
    isolation: isolate;
    margin: 1.6rem 2rem 0;
    border-radius: 1.2rem;
    ${
      !$detail &&
      css`
        /* Fundo da faixa que a foto inteira não cobre (#857): a
         * cor da própria div do post ('surface', a coluna onde o
         * post está) — a faixa se funde ao fundo e parece não ter
         * borda (João, 2026-12-27; antes era o fundo da página,
         * que no escuro destoava da div). */
        background: ${theme.colors.surface};
      `
    }
    ${
      $gallery &&
      !$detail &&
      css`
        /* Galeria do feed: a moldura é uma só por post — o
         * quadrado 1:1, como na foto única. (No detalhe o
         * aspect-ratio segue inline, pela primeira foto.) */
        aspect-ratio: 1 / 1;
        ${
          $frameRatio != null &&
          ($frameAll
            ? css`
                /* Abraço em todas as telas (proposta de
                 * 2026-12-28): todas as fotos do carrossel cabem
                 * no quadrado, então a moldura assume a altura da
                 * que mais precisa — sem o corte de 821px da
                 * #924. A moldura não muda ao navegar. */
                aspect-ratio: ${$frameRatio} / 1;
                max-height: 85vh;
              `
            : css`
                /* Desktop (#924): a moldura abraça a proporção da
                 * primeira foto quando ela sai inteira, com o teto
                 * de 85vh; a moldura não muda ao navegar, então a
                 * altura do post não pula entre as fotos. */
                @media (min-width: 821px) {
                  aspect-ratio: ${$frameRatio} / 1;
                  max-height: 85vh;
                }
              `)
        }
      `
    }
    /* No celular a imagem é full-bleed (#673): borda a borda, sem
       margem lateral nem raio — no feed e no detalhe. EMBUTIDA
       num cartão com respiro (interações do perfil, #1065), a
       foto NÃO vaza: ela alinha com a coluna do texto (a mesma
       margem de 1.6rem do PostContent no celular) e mantém o
       raio — sem isso a foto nascia deslocada do texto, porque o
       full-bleed presume o post colado nas bordas da tela. */
    @media (max-width: 820px) {
      ${
        $embedded
          ? css`
              margin: 1.6rem 1.6rem 0;
              border-radius: 1.2rem;
              /* Embutida, a moldura ocupa a coluna do texto
               inteira e assume o formato da foto (a foto a
               preenche de ponta a ponta, sem faixa e sem
               encolher): é o alinhamento que o feed só tem no
               detalhe. Retrato extremo (fora do abraço) segue
               no quadrado com recorte, como no feed. No PC
               nada muda. */
              width: auto;
              ${
                $frameRatio != null && (!$gallery || $frameAll)
                  ? css`
                      aspect-ratio: ${$frameRatio} / 1;
                      max-height: 85vh;
                    `
                  : css`
                      aspect-ratio: 1 / 1;
                    `
              }
            `
          : css`
              margin: 1.6rem 0 0;
              border-radius: 0;
            `
      }
    }
    ${
      !$detail &&
      !$gallery &&
      $frameRatio != null &&
      css`
        /* Foto única que cabe no quadrado (proposta de
         * 2026-12-28): a moldura abraça o tamanho exato da foto
         * em TODAS as telas — o quadrado é só o máximo. Paisagem
         * abraça na largura da coluna; retrato que cabe
         * (proporção < 1) abraça pela altura do quadrado. Acima
         * do teto de 85vh a foto volta a conter com as faixas
         * mínimas, como no detalhe. O ESTREITAMENTO do retrato
         * (largura pela proporção, centrada pelas margens
         * automáticas) é só do PC: no celular a moldura é
         * full-bleed (#673) e ocupa a largura toda, com a altura
         * pela proporção. Sem o corte de tela, o estreitamento
         * vazava para o celular e a margem automática dele era
         * anulada pelo shorthand de margem do full-bleed (no CSS
         * gerado, a media de celular sai depois da regra base):
         * a moldura estreita colava na esquerda e a folga virava
         * uma faixa só, à direita da foto (#1176). */
        aspect-ratio: ${$frameRatio} / 1;
        max-height: 85vh;
        ${
          $frameRatio < 1 &&
          css`
            @media (min-width: 821px) {
              width: ${$frameRatio * 100}%;
              margin-left: auto;
              margin-right: auto;
            }
          `
        }
      `
    }
    &[role='button'] {
      cursor: pointer;
    }
    ${
      $gallery &&
      $detail &&
      !$stage &&
      css`
        /* Só no detalhe: a altura vem do aspect-ratio da primeira
         foto (inline); o teto segura fotos extremas sem cortar. */
        max-height: 85vh;
        @media (max-width: 820px) {
          /* Quando o teto segura a altura, a moldura encolhe pela
             proporção e CENTRA, com faixas iguais dos dois lados
             (#1149) — sem isso ela ficava colada na esquerda e o
             fundo da página aparecia numa faixa só, à direita. O
             remate é o da moldura do corte (#1014,
             detailCropFrameStyle): largura DEFINIDA a partir da
             proporção (a menor entre a largura cheia e 85vh vezes
             a proporção) + margem inline automática. A margem
             sozinha não basta: a moldura é item do flex em coluna
             do artigo, e margem automática no eixo cruzado troca
             o esticar por largura ajustada ao conteúdo — que se
             resolve pelo tamanho intrínseco das fotos, ou seja,
             a moldura só acertava depois que a foto carregava e
             DESABAVA (caixa de poucos px) enquanto ela não
             carregava ou falhava. Com a largura definida, o
             tamanho da moldura não depende da foto ter carregado:
             antes da medida vale a proporção provisória, como no
             palco. Em largura cheia a largura definida é a
             própria largura e a margem automática é zero: nada
             muda. No desktop a moldura clássica tem margens
             laterais próprias (2rem), fora deste escopo. */
          ${
            $detailRatio != null &&
            css`
              width: min(100%, ${Number((85 * $detailRatio).toFixed(4))}vh);
            `
          }
          margin-inline: auto;
        }
      `
    }
    ${
      $stage &&
      css`
        /* Palco do post aberto no PC (#1109): a moldura é o palco
           inteiro — sem margem, sem raio e sem teto de 85vh; quem
           abraça a foto é a StageHug de cada slide. */
        width: 100%;
        height: 100%;
        margin: 0;
        border-radius: 0;
      `
    }
  `}
`;

export const PostImage = styled.img<{
  $detail?: boolean;
  $embedded?: boolean;
  $fit?: 'cover' | 'contain';
  $frameRatio?: number;
}>`
  ${({ $detail, $embedded, $fit, $frameRatio }) =>
    $detail
      ? css`
          /* Detalhe: largura cheia na proporção natural, teto de
             85vh — a foto sai inteira, como sempre foi. A margem
             automática é o remate da #1149: medida a foto, o
             estilo inline (detailPhotoStyle, o mesmo desenho da
             moldura do corte da #1014) dá ao elemento a largura
             que a proporção pede sob o teto, e é a margem que
             centra essa caixa na moldura, com faixas iguais dos
             dois lados. Sem a medida (ou sem o teto segurar), a
             largura é 100% e a margem automática é zero: nada
             muda. */
          display: block;
          width: 100%;
          height: auto;
          max-height: 85vh;
          margin-inline: auto;
          object-fit: contain;
        `
      : css`
          /* Feed: quadrado fixo (1:1) na largura da coluna. O
             aspect-ratio reserva a altura antes da foto carregar:
             zero salto de layout. O encaixe é o da regra híbrida
             (#857): $fit vem da proporção medida da foto — contain
             (inteira, sobre o fundo limpo da moldura) de 4:5 para
             cima, cover (recorte no centro) no retrato extremo;
             sem medida, cover. */
          display: block;
          width: 100%;
          aspect-ratio: 1 / 1;
          ${
            $frameRatio != null &&
            css`
              /* Moldura que abraça (proposta de 2026-12-28):
               quem define o tamanho é a moldura (Cover), que
               assume a proporção da foto em todas as telas; a
               imagem só preenche a moldura inteira, sem
               aspect-ratio próprio. */
              aspect-ratio: auto;
              height: 100%;
            `
          }
          object-fit: ${$fit ?? 'cover'};
          object-position: center;
          ${
            $embedded &&
            css`
              /* Embutida no celular (#1065), a imagem preenche a
               moldura da coluna: com abraço, ela ocupa a
               moldura inteira (que tem o formato dela); sem
               abraço (retrato extremo), volta ao quadrado com
               o encaixe híbrido. */
              @media (max-width: 820px) {
                ${
                  $frameRatio != null
                    ? css`
                        aspect-ratio: auto;
                        height: 100%;
                      `
                    : css`
                        aspect-ratio: 1 / 1;
                        height: auto;
                      `
                }
              }
            `
          }
        `}
`;

/**
 * Moldura do post aberto com corte (#1014): o tamanho vem do
 * estilo inline (proporção do retângulo + teto de 85vh); aqui só o
 * recorte do que a foto ampliada vaza.
 */
export const DetailCropFrame = styled.div`
  position: relative;
  overflow: hidden;
`;

/** Foto dentro da moldura cortada: posição/tamanho vêm do estilo inline. */
export const DetailCropImage = styled.img`
  display: block;
  user-select: none;
  -webkit-user-drag: none;
`;

export const PostContent = styled.div`
  ${() => css`
    padding: 1.2rem 2rem 0;

    @media (max-width: 820px) {
      padding: 1.2rem 1.6rem 0;
    }
  `}
`;

export const H2 = styled.h2`
  ${({ theme }) => css`
    font-size: 1.9rem;
    font-weight: ${theme.font.weight.bold};
    line-height: 1.3;
    color: ${theme.colors.navy};
    word-wrap: break-word;
  `}
`;

export const Texts = styled.p<{ $fontSmall?: boolean }>`
  ${({ theme, $fontSmall }) => css`
    margin-top: ${$fontSmall ? '0' : '0.8rem'};
    font-size: ${$fontSmall ? '1.3rem' : '1.5rem'};
    line-height: 1.55;
    color: ${theme.colors.textMuted};
    word-wrap: break-word;
    white-space: pre-line;
  `}
`;

export const ShowMore = styled.button`
  ${({ theme }) => css`
    margin-left: 0.2rem;
    padding: 0.6rem 0.4rem;
    border: none;
    background: none;
    color: ${theme.colors.mintDark};
    font-size: 1.4rem;
    font-weight: ${theme.font.weight.bold};
    cursor: pointer;

    &:hover {
      text-decoration: underline;
    }
  `}
`;

export const BottomDiv = styled.div<{ $wide?: boolean }>`
  ${({ $wide }) => css`
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 1.2rem;
    /* Na coluna do post aberto no PC (#1109) a barra fica colada
       no texto: quem empurra o restante para baixo é a área de
       comentários flexível, não esta margem. */
    margin-top: ${$wide ? '0' : 'auto'};
    padding: 1.2rem 2rem 1.2rem;

    @media (max-width: 820px) {
      padding: 1.2rem 1.6rem;
    }
  `}
`;

export const TitleButton = styled.button`
  display: block;
  padding: 0;
  border: 0;
  background: none;
  text-align: left;
  cursor: pointer;
`;

export const HiddenNotice = styled.p`
  ${({ theme }) => css`
    margin: 1.6rem 1.6rem 0;
    padding: 1.2rem 1.6rem;
    border-radius: 1.2rem;
    background: ${theme.colors.mintSoft};
    color: ${theme.colors.navy};
    font-size: 1.4rem;
    line-height: 1.5;
  `}
`;

export {
  AuthorRow,
  AuthorImage,
  AuthorContentDiv,
  AuthorName,
} from './author-styles';

export {
  MetaRow,
  RightActions,
  Count,
  CommentButton,
  IconAction,
  ReactionWrap,
  CountButton,
} from './reaction-styles';
