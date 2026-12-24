import styled, { css } from 'styled-components';

/**
 * Área do carrossel que recebe o gesto: a rolagem vertical da
 * página continua pelo toque (pan-y); o arrasto horizontal é nosso.
 */
export const Viewport = styled.div<{ $clickable?: boolean }>`
  position: relative;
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

/** Foto inteira no detalhe (contain), como a visualização de hoje. */
export const SlideImageContain = styled.img`
  display: block;
  max-width: 100%;
  max-height: 100%;
  width: auto;
  height: auto;
  object-fit: contain;
  user-select: none;
  -webkit-user-drag: none;
`;

export const NavButton = styled.button<{ $side: 'left' | 'right' }>`
  ${({ theme, $side }) => css`
    position: absolute;
    top: 50%;
    ${$side === 'left' ? 'left: 1.2rem;' : 'right: 1.2rem;'}
    transform: translateY(-50%);
    z-index: 2;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 4rem;
    height: 4rem;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.94);
    color: ${theme.colors.navy};
    box-shadow: ${theme.shadows.card};
    cursor: pointer;

    svg {
      width: 2.2rem;
      height: 2.2rem;
    }

    &:hover {
      background: ${theme.colors.white};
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
