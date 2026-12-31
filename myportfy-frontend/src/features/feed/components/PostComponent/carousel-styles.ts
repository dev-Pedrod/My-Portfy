import styled, { css } from 'styled-components';

/**
 * Área do carrossel que recebe o gesto: a rolagem vertical da
 * página continua pelo toque (pan-y); o arrasto horizontal é nosso.
 * No palco do post aberto no PC (#1109) ela vira o contêiner de
 * referência (container-type: size) das unidades cqw/cqh com que
 * cada foto se encaixa inteira no palco (StageHug).
 */
export const Viewport = styled.div<{ $clickable?: boolean; $stage?: boolean }>`
  position: relative;
  z-index: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  touch-action: pan-y;
  ${({ $clickable }) =>
    $clickable &&
    css`
      cursor: pointer;
    `}
  ${({ $stage }) =>
    $stage &&
    css`
      container-type: size;
    `}

  &:focus-visible {
    outline: 0.3rem solid ${({ theme }) => theme.colors.focusRing};
    outline-offset: -0.3rem;
  }
`;

export const Track = styled.div<{ $dragging: boolean }>`
  display: flex;
  height: 100%;
  will-change: transform;
  ${({ $dragging }) =>
    !$dragging &&
    css`
      transition: transform 300ms ease;
    `}
`;

export const Slide = styled.div`
  position: relative;
  flex: 0 0 100%;
  height: 100%;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
`;

/**
 * Foto do slide. No DETALHE sai inteira dentro da moldura da
 * galeria (#709): contain, sem recorte. No FEED vale a regra
 * híbrida da #857, igual à foto única: $fit vem da proporção
 * medida da foto — contain (inteira, sobre o fundo limpo da
 * moldura) de 4:5 para cima, cover (recorte no centro) no
 * retrato extremo; sem medida, cover.
 */
export const SlideImageCover = styled.img<{
  $detail?: boolean;
  $fit?: 'cover' | 'contain';
}>`
  display: block;
  width: 100%;
  height: 100%;
  object-fit: ${({ $detail, $fit }) =>
    $detail ? 'contain' : ($fit ?? 'cover')};
  object-position: center;
  user-select: none;
  -webkit-user-drag: none;
`;

/**
 * Slide do detalhe com corte salvo (#1014): a moldura do post já
 * assumiu a proporção do retângulo; aqui a foto entra ampliada e
 * deslocada pelo estilo inline, e o que vaza é cortado.
 */
export const SlideCropFrame = styled.div`
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
`;

export const SlideCropImage = styled.img`
  display: block;
  user-select: none;
  -webkit-user-drag: none;
`;

/**
 * Bolinhas de posição da galeria: a foto atual é a pílula branca
 * alongada; as demais, círculos translúcidos — o padrão dos apps
 * de foto que o João apontou (2026-12-24). Substituem as setas
 * laterais e o selo numérico. O botão é a área de toque; o span é
 * a bolinha visual.
 */
export const Dots = styled.div`
  position: absolute;
  left: 50%;
  bottom: 0.8rem;
  transform: translateX(-50%);
  /* Navegação acima do selo de visualizações (z-index 4 em
     view-count-styles; a dica do selo é 5, mas dentro do contexto
     dele): bolinha é controle, selo é informação. Em moldura
     estreita — a do detalhe com foto extrema sob o teto de 85vh
     (#1149), ou a moldura desabada enquanto a foto não carrega —
     o selo, ancorado no canto, cobre as bolinhas do centro e
     engolia o toque delas: a galeria ficava sem navegação por
     bolinha (#1159). Fora da sobreposição, nada muda: as caixas
     não se tocam e a pintura é a mesma. E este 6 só disputa
     DENTRO da moldura: o Cover isola o empilhamento dos controles
     (#1156), então as bolinhas nunca vazam para cima de barras
     da tela. */
  z-index: 6;
  display: flex;
  align-items: center;
  gap: 0.2rem;
`;

export const Dot = styled.button<{ $active: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.6rem 0.25rem;
  border: none;
  background: transparent;
  cursor: pointer;

  span {
    display: block;
    height: 0.8rem;
    width: ${({ $active }) => ($active ? '2.4rem' : '0.8rem')};
    border-radius: 999px;
    background: ${({ theme, $active }) =>
      $active ? theme.colors.onMedia : theme.colors.onMediaDim};
    /* Sombra escura suave: sobre a faixa limpa da foto inteira
       (#857) a bolinha branca/translúcida sumia; a sombra devolve
       o contraste sem mudar a linguagem das bolinhas. */
    box-shadow: ${({ theme }) => theme.shadows.onMediaDot};
    transition:
      width 200ms ease,
      background-color 200ms ease;
  }

  &:focus-visible {
    outline: 0.3rem solid ${({ theme }) => theme.colors.focusRing};
    outline-offset: -0.2rem;
    border-radius: 999px;
  }
`;

/**
 * Moldura que abraça a foto no palco do post aberto no PC (#1109):
 * a foto entra inteira, sem corte, e os controles (contador,
 * bolinhas, setas, selo de visualizações) moram NELA, não no
 * palco — por isso a moldura tem exatamente o tamanho da foto
 * exibida. O tamanho sai da proporção medida da foto (--stage-ratio,
 * via estilo inline) combinada com o palco, que é o contêiner de
 * referência (container-type: size no Viewport/StageCover): a
 * largura é a menor entre a largura do palco e a altura do palco
 * vezes a proporção; a altura segue pela proporção. Sem a medida
 * (foto ainda carregando), vale o 4/3 provisório, como no detalhe
 * clássico.
 */
export const StageHug = styled.div`
  position: relative;
  flex: none;
  aspect-ratio: var(--stage-ratio, 4 / 3);
  width: min(100cqw, calc(100cqh * var(--stage-ratio, 4 / 3)));
  max-height: 100cqh;
`;

/**
 * Seta de navegação do palco (#1109, item de PC da #1108): só o
 * contorno branco com sombra leve, sem círculo e sem fundo, na
 * borda da foto (dentro da StageHug). No celular não há setas:
 * lá a navegação segue pelo deslize.
 */
export const StageArrow = styled.button<{ $side: 'left' | 'right' }>`
  ${({ theme, $side }) => css`
    position: absolute;
    top: 50%;
    ${$side === 'left' ? 'left: 0.6rem;' : 'right: 0.6rem;'}
    transform: translateY(-50%);
    z-index: 3;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0.6rem;
    border: none;
    background: transparent;
    color: ${theme.colors.onMedia};
    cursor: pointer;
    filter: drop-shadow(0 0.1rem 0.4rem rgba(0, 0, 0, 0.55));

    &:focus-visible {
      outline: 0.3rem solid ${theme.colors.focusRing};
      outline-offset: -0.2rem;
      border-radius: 999px;
    }
  `}
`;

/** Selo numérico de posição (3/5) — fica junto das bolinhas (João, 2026-12-24). */
export const PositionBadge = styled.span`
  ${({ theme }) => css`
    position: absolute;
    top: 1.2rem;
    right: 1.2rem;
    z-index: 2;
    padding: 0.3rem 0.9rem;
    border-radius: 999px;
    background: ${theme.colors.onMediaBadge};
    color: ${theme.colors.onMedia};
    font-size: 1.25rem;
    font-weight: ${theme.font.weight.bold};
    line-height: 1.5;
    pointer-events: none;
  `}
`;
