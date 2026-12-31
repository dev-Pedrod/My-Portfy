import { describe, expect, it } from 'vitest';

import postCardStyles from './styles.ts?raw';
import viewCountStyles from './view-count-styles.ts?raw';
import reactionStyles from './reaction-styles.ts?raw';
import carouselStyles from './carousel-styles.ts?raw';
import authorStyles from './author-styles.ts?raw';
import detailModalStyles from '../PostDetailModal/styles.ts?raw';
import commentsStyles from '../../../engagement/components/PostComments/styles.ts?raw';
import templateCardStyles from '../../../portfolio/components/TemplatesSection/styles.ts?raw';
import portfolioStyles from '../../../portfolio/templates/generic/styles/sections.ts?raw';

/**
 * Cards não se movem no hover (#88): nada de transform dentro de
 * bloco &:hover nos estilos de card de publicação, template e
 * projeto do portfólio. Sombra discreta continua permitida.
 */
function hoverBlocks(source: string): string[] {
  return [...source.matchAll(/&:hover[^{]*\{([^}]*)\}/g)].map((m) => m[1]);
}

describe('card hover (#88)', () => {
  it.each([
    ['post', postCardStyles],
    ['template', templateCardStyles],
    ['portfolio project', portfolioStyles],
  ])('%s card does not move on hover', (_name, source) => {
    for (const block of hoverBlocks(source)) {
      // Swatch de cor do editor não é card; ele fica fora desta regra
      // apenas no arquivo do portfólio, então filtramos scale de swatch
      // pelo contexto: cards usam translate, nunca scale.
      expect(block).not.toMatch(/translate/);
    }
  });

  it('publicação em coluna contínua: sem sombra de card no hover', () => {
    const blocks = hoverBlocks(postCardStyles);
    expect(blocks.every((block) => !block.includes('transform'))).toBe(true);
    expect(postCardStyles).toContain('border-bottom:');
  });
});

describe('post cover image (feed quadrado 2026-12-25; detalhe #709)', () => {
  it('feed: moldura quadrada (1:1) sempre no mesmo tamanho, com fundo limpo sólido', () => {
    // Decisão do dono do produto: toda imagem do feed na mesma
    // moldura, padrão dos apps de foto — substitui no feed o modo
    // contido da #709 (que segue valendo no detalhe). A faixa que
    // a foto inteira não cobre (#857) é a cor da div do post
    // (`surface`), sólida, para se fundir ao fundo sem borda
    // aparente (João, 2026-12-27) — o borrão da própria foto foi
    // mostrado e rejeitado.
    expect(postCardStyles).toContain('aspect-ratio: 1 / 1');
    expect(postCardStyles).toContain('background: ${theme.colors.surface}');
    expect(postCardStyles).not.toContain('blur');
    expect(postCardStyles).not.toContain('max-height: min(72vh, 64rem)');
    expect(postCardStyles).not.toContain('margin: 0 auto');
  });

  it('feed: o encaixe é dinâmico pela proporção medida (#857), com cover de padrão', () => {
    // $fit vem de feedImageFit: contain de 4:5 para cima, cover no
    // retrato extremo e enquanto a foto não carregou.
    expect(postCardStyles).toContain("object-fit: ${$fit ?? 'cover'}");
    expect(carouselStyles).toContain("$detail ? 'contain' : ($fit ?? 'cover')");
  });

  it('bolinhas do carrossel têm sombra para não sumir sobre a faixa limpa (#857)', () => {
    // Branco/translúcido sobre o fundo claro da foto inteira
    // perdia o contraste; a sombra escura suave devolve.
    expect(carouselStyles).toContain('box-shadow:');
    expect(carouselStyles).toContain('theme.shadows.onMediaDot');
  });

  it('detalhe mostra a foto em largura cheia, com teto de 85vh', () => {
    // O modo que era do feed: a foto define a altura na largura toda.
    expect(postCardStyles).toContain('width: 100%');
    expect(postCardStyles).toContain('height: auto');
    expect(postCardStyles).toContain('max-height: 85vh');
    expect(postCardStyles).toContain('object-fit: contain');
  });
});

/**
 * Moldura desktop da foto larga (#924): no PC a coluna é larga
 * (~622px) e a foto 16:9 inteira deixava ~136px de faixa em cima
 * e embaixo no quadrado 1:1. Acima de 821px — o corte que separa
 * o desktop do full-bleed do celular nestes estilos — a moldura
 * da foto inteira abraça a proporção dela, com teto de 85vh.
 * Da #924 resta neste arquivo só o caminho legado do carrossel
 * (abraço pela primeira foto); o abraço geral virou a regra da
 * proposta de 2026-12-28, no describe seguinte.
 */
describe('post cover frame on desktop (#924)', () => {
  // A declaração do abraço, inteira: media + proporção + teto.
  const hugPattern =
    /@media \(min-width: 821px\) \{\s*aspect-ratio: \$\{\$frameRatio\} \/ 1;\s*max-height: 85vh;/g;

  it('só o carrossel legado abraça dentro da media de desktop', () => {
    expect(postCardStyles.match(hugPattern)).toHaveLength(1);
  });
});

/**
 * Moldura que abraça em todas as telas (proposta de 2026-12-28):
 * o quadrado é só o tamanho máximo — foto única que cabe inteira
 * e carrossel em que todas cabem têm a moldura no tamanho exato
 * da foto, no celular também (o João mostrou o feed do celular
 * com faixas enormes numa foto 16:9). A declaração do abraço
 * geral NÃO fica dentro da media de desktop.
 */
describe('post cover frame hug on all screens (proposta 2026-12-28)', () => {
  // A declaração do abraço geral, inteira: proporção + teto, sem media.
  const hugAllPattern =
    /aspect-ratio: \$\{\$frameRatio\} \/ 1;\s*max-height: 85vh;/g;

  it('foto única e carrossel-que-cabe abraçam fora da media de desktop', () => {
    // Um bloco na foto única (Cover) e um no carrossel (Cover,
    // ramo $frameAll); o terceiro match é o legado da #924,
    // dentro da media — por isso o total é 3 e o de desktop é 1.
    // O quarto match é do post embutido (#1065, interações do
    // perfil): no celular a moldura assume o formato da foto na
    // largura da coluna do texto, dentro da media de celular.
    expect(postCardStyles.match(hugAllPattern)).toHaveLength(4);
  });

  it('a base sem medida segue o quadrado 1:1', () => {
    expect(postCardStyles).toContain('aspect-ratio: 1 / 1');
  });
});

/**
 * Detalhe com foto alta (#1149): quando o teto de 85vh segura a
 * altura, a caixa da foto encolhe pela proporção — na galeria, a
 * moldura (Cover com aspect-ratio inline + max-height); na foto
 * única, o elemento da imagem, que ganha a largura do abraço pelo
 * estilo inline quando a foto é medida (detailPhotoStyle). Sem
 * centrar, a caixa encolhida ficava colada na esquerda e o fundo
 * da página aparecia numa faixa só, à direita da foto (print do
 * João no celular). O remate é o da moldura do corte (#1014,
 * detailCropFrameStyle): largura DEFINIDA a partir da proporção
 * (min(100%, 85vh × proporção)) + margem inline automática — zero
 * em largura cheia, centra a caixa quando ela encolhe, com faixas
 * iguais dos dois lados. A margem SOZINHA não resolve na galeria:
 * a moldura é item do flex em coluna do artigo, margem automática
 * no eixo cruzado troca o esticar por largura ajustada ao
 * conteúdo, que se resolve pelo tamanho intrínseco das fotos — a
 * moldura desabava enquanto a foto não carregava (a E2E provou:
 * caixa de poucos px e a maior imagem do diálogo virando o
 * avatar). Com a largura definida, o tamanho da moldura não
 * depende da foto ter carregado.
 */
describe('detalhe: foto centrada quando o teto de 85vh encolhe a caixa (#1149)', () => {
  const coverBlock = postCardStyles.slice(
    postCardStyles.indexOf('export const Cover'),
    postCardStyles.indexOf('export const PostImage'),
  );
  const postImageBlock = postCardStyles.slice(
    postCardStyles.indexOf('export const PostImage'),
    postCardStyles.indexOf('export const DetailCropFrame'),
  );

  it('foto única do detalhe: a imagem centra na moldura ao encolher', () => {
    expect(postImageBlock).toContain('margin-inline: auto');
    // O contrato da #709 segue: largura cheia, proporção natural,
    // teto de 85vh, foto inteira.
    expect(postImageBlock).toContain('max-height: 85vh');
    expect(postImageBlock).toContain('object-fit: contain');
  });

  it('galeria do detalhe: a moldura centra ao encolher, no escopo do celular', () => {
    // O bloco da galeria do detalhe é o último da Cover; é nele
    // que mora o teto de 85vh do detalhe.
    const detailGalleryBlock = coverBlock.slice(
      coverBlock.lastIndexOf('$gallery'),
    );
    expect(detailGalleryBlock).toContain('max-height: 85vh');
    expect(detailGalleryBlock).toContain('margin-inline: auto');
    // A largura é definida a partir da proporção da moldura
    // ($detailRatio): é ela que impede a moldura de depender do
    // tamanho intrínseco da foto (desabava sem a foto carregada).
    expect(detailGalleryBlock).toContain('width: min(100%,');
    expect(detailGalleryBlock).toContain('$detailRatio');
    // Só no celular: no desktop a moldura clássica tem margens
    // laterais próprias (2rem) que a margem automática zeraria.
    expect(detailGalleryBlock).toContain('@media (max-width: 820px)');
  });
});

describe('feed no celular: o retrato que cabe não estreita a moldura (#1176)', () => {
  const coverBlock = postCardStyles.slice(
    postCardStyles.indexOf('export const Cover'),
    postCardStyles.indexOf('export const PostImage'),
  );

  it('o estreitamento do retrato (largura pela proporção + margens automáticas) é só do PC', () => {
    // A declaração mora dentro da media de desktop. Fora dela,
    // no celular, ela estreitava a moldura (80% numa 4:5) e a
    // margem automática da centragem era anulada pelo shorthand
    // de margem do full-bleed (#673): no CSS gerado a media de
    // celular sai depois da regra base e o `margin` dela zera as
    // margens laterais. A moldura estreita colava na esquerda e
    // a folga inteira virava uma faixa à direita da foto (print
    // do João). A geometria de tela é a jornada da #1176 em
    // feed-photo-frame.spec.ts.
    const narrowing =
      /@media \(min-width: 821px\) \{\s*width: \$\{\$frameRatio \* 100\}%;\s*margin-left: auto;\s*margin-right: auto;\s*\}/;
    expect(coverBlock).toMatch(narrowing);
    // E é a única largura pela proporção da Cover: nenhuma cópia
    // fora da media pode voltar a estreitar no celular.
    expect(coverBlock.match(/width: \$\{\$frameRatio \* 100\}%/g)).toHaveLength(
      1,
    );
  });

  it('o abraço pela proporção segue fora de media: é ele que dá a altura da moldura no celular', () => {
    // Largura toda (full-bleed) × altura pela proporção = a foto
    // inteira sem faixa, no celular também.
    expect(coverBlock).toMatch(
      /aspect-ratio: \$\{\$frameRatio\} \/ 1;\s*max-height: 85vh;/,
    );
  });
});

describe('post action bar right group (#1066)', () => {
  it('a linha ocupa a largura toda e o grupo da direita cola no canto', () => {
    // Sem o flex: 1 na linha, o margin-left: auto do grupo da
    // direita (salvar, denunciar e ações do autor) não tem de onde
    // empurrar: os dois lados da regra moram neste arquivo.
    expect(reactionStyles).toContain('flex: 1');
    expect(reactionStyles).toContain('margin-left: auto');
  });
});

describe('feed divider and top comment (#361)', () => {
  it('posts are separated by a 3px gray band', () => {
    expect(postCardStyles).toContain('border-bottom: 0.3rem solid');
  });
});

describe('post header author row', () => {
  // Regressão da #669 — coberto por este teste (auditoria #734).
  it('nome do autor fica colado na foto: sem margem automática no último filho', () => {
    // A margem automática empurrava o menu de opções (três pontos)
    // para a direita; o menu saiu do cabeçalho na #546 e a regra
    // órfã passou a empurrar o bloco do nome. Não pode voltar.
    expect(authorStyles).not.toContain('margin-left: auto');
    expect(authorStyles).not.toContain(':last-child');
  });
});

describe('post aberto em duas colunas no PC (#1109)', () => {
  it('o modal largo é fixo: mesma largura e altura para qualquer foto', () => {
    expect(detailModalStyles).toContain('width: min(118rem, 100%)');
    expect(detailModalStyles).toContain(
      'height: min(86rem, calc(100dvh - 4.8rem))',
    );
    // E o tamanho fixo só existe acima de 821px: o celular segue
    // com o diálogo de sempre.
    expect(detailModalStyles).toContain('@media (min-width: 821px)');
  });

  it('a StageHug abraça a foto pelas unidades do contêiner do palco', () => {
    expect(carouselStyles).toContain('container-type: size');
    expect(carouselStyles).toContain(
      'width: min(100cqw, calc(100cqh * var(--stage-ratio, 4 / 3)))',
    );
    expect(carouselStyles).toContain('aspect-ratio: var(--stage-ratio, 4 / 3)');
  });

  it('a seta do palco é só contorno: sem fundo, sem círculo, com sombra leve', () => {
    const arrowBlock =
      carouselStyles.match(/export const StageArrow[\s\S]*?`;/m)?.[0] ?? '';
    expect(arrowBlock).toContain('background: transparent');
    // Sem círculo atrás da seta (o border-radius que existe é só
    // o do contorno de foco, nunca um fundo redondo) e nenhum
    // outro fundo além do transparente.
    expect(arrowBlock).not.toContain('border-radius: 50%');
    const backgrounds = [...arrowBlock.matchAll(/background:\s*([^;]+);/g)].map(
      (match) => match[1].trim(),
    );
    expect(backgrounds).toEqual(['transparent']);
    expect(arrowBlock).toContain('drop-shadow');
  });

  it('o palco usa o fundo do tema e a coluna tem a divisória à esquerda', () => {
    expect(postCardStyles).toContain('export const Stage');
    expect(postCardStyles).toContain('export const DetailColumn');
    expect(postCardStyles).toContain('border-left: 0.1rem solid');
  });

  it('só a lista de comentários rola, com barra fina visível', () => {
    expect(commentsStyles).toContain('export const CommentsScroll');
    expect(commentsStyles).toContain('scrollbar-width: thin');
    expect(commentsStyles).toContain('overflow-y: auto');
  });
});

describe('top bar do post aberto no celular (#1037, emenda #1108)', () => {
  const topBarBlock =
    detailModalStyles.match(/export const TopBar[\s\S]*?`;/)?.[0] ?? '';
  const backButtonBlock =
    detailModalStyles.match(/export const BackButton[\s\S]*?`;/)?.[0] ?? '';

  it('a barra é colada no topo e nas laterais: sem padding', () => {
    // Emenda da #1108 (João, 2026-12-29): o padding de
    // 1rem × 1.4rem do protótipo da #1037 fazia a barra parecer
    // flutuando dentro do diálogo; a barra encosta nas bordas.
    expect(topBarBlock).toContain('padding: 0;');
    expect(topBarBlock).not.toContain('padding: 1rem 1.4rem');
  });

  it('a divisória fina segue logo abaixo da barra e a barra some no PC', () => {
    expect(topBarBlock).toContain('border-bottom: 0.1rem solid');
    expect(topBarBlock).toContain('@media (min-width: 821px)');
    expect(topBarBlock).toContain('display: none');
  });

  it('o Voltar tem 4.5rem: com a divisória, a barra fecha em 46px', () => {
    // 45px do botão + 1px da divisória = 46px de barra, e o
    // alvo de toque fica acima do mínimo de 44px do celular.
    expect(backButtonBlock).toContain('width: 4.5rem');
    expect(backButtonBlock).toContain('height: 4.5rem');
  });
});

describe('bolinhas do carrossel confinadas na moldura (#1156, #1159)', () => {
  const coverBlock =
    postCardStyles.match(/export const Cover[\s\S]*?`;/)?.[0] ?? '';
  const zIndexOf = (block: string) =>
    Number(block.match(/z-index:\s*(\d+)/)?.[1] ?? Number.NaN);
  const dotsBlock =
    carouselStyles.match(/export const Dots[\s\S]*?`;/)?.[0] ?? '';
  const badgeBlock =
    viewCountStyles.match(/export const Badge[\s\S]*?`;/)?.[0] ?? '';

  it('a moldura isola o empilhamento: os controles da foto não vazam para a tela', () => {
    // Sem o isolamento, o z-index das bolinhas disputava no
    // contexto da tela inteira e elas pintavam por cima da barra
    // fixa "Publicação" quando a moldura rolava para baixo dela
    // (print do João, 2026-12-30): a foto saía de cena e as
    // bolinhas ficavam flutuando sobre o título.
    expect(coverBlock).toContain('isolation: isolate;');
  });

  it('dentro da moldura, as bolinhas seguem acima do selo e clicáveis (#1159)', () => {
    const dotsZ = Number(dotsBlock.match(/z-index: (\d+)/)?.[1]);
    const badgeZ = Number(badgeBlock.match(/z-index: (\d+)/)?.[1]);
    expect(dotsZ).toBe(6);
    expect(badgeZ).toBe(4);
    expect(dotsZ).toBeGreaterThan(badgeZ);
  });

  it('a navegação fica acima do selo: o toque da bolinha não cai no selo', () => {
    // O selo é informação e as bolinhas são o controle de
    // navegação da galeria; os dois moram na mesma moldura. Em
    // moldura estreita (foto extrema sob o teto de 85vh no
    // detalhe, ou a moldura desabada da #1149 enquanto a foto
    // não carrega) o selo cobre o centro das bolinhas 2 e 3 —
    // com o selo acima na pintura, ele engolia o toque delas e
    // a galeria ficava sem navegação por bolinha. A jornada de
    // tela é a da #1159 em post-detail-topbar.spec.ts.
    expect(zIndexOf(dotsBlock)).toBeGreaterThan(zIndexOf(badgeBlock));
  });

  it('a dica do selo segue sem eventos de ponteiro: nunca intercepta clique', () => {
    const tipBlock =
      viewCountStyles.match(/export const Tip[\s\S]*?`;/)?.[0] ?? '';
    expect(tipBlock).toContain('pointer-events: none');
  });
});
