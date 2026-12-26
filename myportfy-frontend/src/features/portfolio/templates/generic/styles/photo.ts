import styled, { css } from 'styled-components';

/* Foto do portfólio: preview arrastável + controles de ajuste (#80). */
export const PhotoPreview = styled.div`
  ${({ theme }) => css`
    position: relative;
    aspect-ratio: 4 / 3;
    margin-bottom: 1.2rem;
    border-radius: 46% 54% 52% 48% / 44% 46% 54% 56%;
    overflow: hidden;
    background: ${theme.colors.mintSoft};
    cursor: grab;
    touch-action: none;
    user-select: none;

    &:active {
      cursor: grabbing;
    }

    &[data-shape='circle'] {
      aspect-ratio: 1;
      border-radius: 50%;
    }
    &[data-shape='rounded'] {
      border-radius: 2.4rem;
    }
    &[data-shape='arch'] {
      border-radius: 999px 999px 2.4rem 2.4rem;
    }
    &[data-shape='rectangle'] {
      border-radius: 0.8rem;
    }
    &[data-shape='none'] {
      border-radius: 0;
    }

    img {
      position: absolute;
      max-width: none;
      pointer-events: none;
      filter: drop-shadow(0 1.2rem 1.8rem rgba(16, 21, 34, 0.18));
    }
  `}
`;

export const PhotoActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.8rem;
  margin-bottom: 1.4rem;
`;

export const PhotoSlider = styled.label`
  ${({ theme }) => css`
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: 0.4rem 1rem;
    margin-top: 1rem;
    font-size: 1.35rem;
    font-weight: 700;
    color: ${theme.colors.navy};

    span {
      font-weight: 400;
      color: ${theme.colors.textMuted};
      font-variant-numeric: tabular-nums;
    }

    input[type='range'] {
      grid-column: 1 / -1;
      width: 100%;
      min-height: 3.2rem;
      accent-color: ${theme.colors.mintDark};
      cursor: pointer;
    }
  `}
`;

export const HiddenFileInput = styled.input`
  display: none;
`;

/** Card de publicação destacada: clicável, sem movimento no hover. */
