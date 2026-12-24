import styled, { css } from 'styled-components';

/**
 * Área do carrossel que recebe o gesto: a rolagem vertical da
 * página continua pelo toque (pan-y); o arrasto horizontal é nosso.
 */
export const Viewport = styled.div<{ $clickable?: boolean }>`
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

/** Foto enquadrada (cover) com o recorte salvo aplicado por cima. */
export const SlideImageCover = styled.img`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
  display: block;
  user-select: none;
  -webkit-user-drag: none;
`;

/**
 * Setas de navegação (#687): só o traço da seta em navy, sem o
 * círculo branco de fundo, com contorno branco ao redor do traço
 * (sombras projetadas nos quatro lados) para a seta continuar
 * visível sobre fotos escuras e pretas.
 */
export const NavButton = styled.button<{ $side: 'left' | 'right' }>`
  ${({ theme, $side }) => css`
    position: absolute;
    top: 50%;
    ${$side === 'left' ? 'left: 0.6rem;' : 'right: 0.6rem;'}
    transform: translateY(-50%);
    z-index: 2;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 3.6rem;
    height: 3.6rem;
    padding: 0;
    border: none;
    background: transparent;
    color: ${theme.colors.navy};
    cursor: pointer;

    svg {
      width: 2.6rem;
      height: 2.6rem;
      filter: drop-shadow(0.18rem 0 0 rgba(255, 255, 255, 0.95))
        drop-shadow(-0.18rem 0 0 rgba(255, 255, 255, 0.95))
        drop-shadow(0 0.18rem 0 rgba(255, 255, 255, 0.95))
        drop-shadow(0 -0.18rem 0 rgba(255, 255, 255, 0.95))
        drop-shadow(0 0 0.45rem rgba(255, 255, 255, 0.65));
    }

    &:hover svg {
      transform: scale(1.12);
    }

    &:focus-visible {
      outline: 0.3rem solid ${theme.colors.focusRing};
      outline-offset: 0.2rem;
    }
  `}
`;

export const PositionBadge = styled.span`
  ${({ theme }) => css`
    position: absolute;
    top: 1.2rem;
    right: 1.2rem;
    z-index: 2;
    padding: 0.3rem 0.9rem;
    border-radius: 999px;
    background: rgba(16, 21, 34, 0.72);
    color: ${theme.colors.white};
    font-size: 1.25rem;
    font-weight: ${theme.font.weight.bold};
    line-height: 1.5;
    pointer-events: none;
  `}
`;
