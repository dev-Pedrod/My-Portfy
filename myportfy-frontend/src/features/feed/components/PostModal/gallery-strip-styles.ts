import styled, { css } from 'styled-components';

export const Strip = styled.div`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: 0.8rem;
    /* A faixa é a própria área de rolagem horizontal (#679): as
       miniaturas rolam dentro dela, com a barra invisível, sem
       vazar para o modal. O padding guarda o espaço do botão de
       remover, que fica 0.6rem para fora de cada miniatura, e das
       bordas de foco; a soma com a margem mantém o respiro original
       de 1.2rem acima da faixa. */
    margin-top: 0.2rem;
    padding: 1rem 0.8rem 0.6rem 0;
    min-width: 0;
    overflow-x: auto;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  `}
`;

export const ThumbWrap = styled.div<{ $selected: boolean }>`
  ${({ theme, $selected }) => css`
    position: relative;
    flex-shrink: 0;
    width: 6.4rem;
    height: 6.4rem;
    border-radius: 1rem;
    outline: ${
      $selected
        ? `0.3rem solid ${theme.colors.mintStrong}`
        : '0.3rem solid transparent'
    };
    outline-offset: -0.3rem;
  `}
`;

export const ThumbButton = styled.button<{ $dragging: boolean }>`
  ${({ theme, $dragging }) => css`
    display: block;
    width: 100%;
    height: 100%;
    padding: 0;
    border: none;
    border-radius: 1rem;
    overflow: hidden;
    background: ${theme.colors.surfaceMuted};
    cursor: grab;
    /* O arrasto horizontal é do gesto da faixa; a rolagem vertical
       da página continua passando pelo toque. */
    touch-action: pan-y;
    ${
      $dragging &&
      css`
        cursor: grabbing;
        box-shadow: ${theme.shadows.cardHover};
      `
    }

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
      user-select: none;
      -webkit-user-drag: none;
      pointer-events: none;
    }

    &:focus-visible {
      outline: 0.3rem solid ${theme.colors.focusRing};
      outline-offset: 0.2rem;
    }
  `}
`;

export const CoverBadge = styled.span`
  ${({ theme }) => css`
    position: absolute;
    left: 0.4rem;
    bottom: 0.4rem;
    z-index: 2;
    padding: 0.2rem 0.6rem;
    border-radius: 999px;
    background: ${theme.colors.onMediaBadgeSoft};
    color: ${theme.colors.onMedia};
    font-size: 1.05rem;
    font-weight: ${theme.font.weight.bold};
    line-height: 1.4;
    pointer-events: none;
  `}
`;

export const ThumbRemove = styled.button`
  ${({ theme }) => css`
    position: absolute;
    top: -0.6rem;
    right: -0.6rem;
    z-index: 3;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2.2rem;
    height: 2.2rem;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: ${theme.colors.onMediaBadgeStrong};
    color: ${theme.colors.onMedia};
    cursor: pointer;

    svg {
      width: 1.2rem;
      height: 1.2rem;
    }

    &:hover {
      background: ${theme.colors.navySurface};
    }

    &:focus-visible {
      outline: 0.3rem solid ${theme.colors.focusRing};
      outline-offset: 0.2rem;
    }
  `}
`;

export const AddTile = styled.label`
  ${({ theme }) => css`
    position: relative;
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 6.4rem;
    height: 6.4rem;
    border: 0.2rem dashed ${theme.colors.border};
    border-radius: 1rem;
    background: transparent;
    color: ${theme.colors.textMuted};
    cursor: pointer;

    svg {
      width: 2.2rem;
      height: 2.2rem;
    }

    &:hover {
      color: ${theme.colors.mintDark};
      border-color: ${theme.colors.mintStrong};
    }

    &:focus-within {
      outline: 0.3rem solid ${theme.colors.focusRing};
      outline-offset: 0.2rem;
    }
  `}
`;

export const AddTileInput = styled.input`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
`;

export const StripCount = styled.span`
  ${({ theme }) => css`
    margin-left: auto;
    flex-shrink: 0;
    font-size: 1.3rem;
    color: ${theme.colors.textMuted};
  `}
`;
