import styled, { css } from 'styled-components';

export const PostPicker = styled.div`
  ${({ theme }) => css`
    margin-top: 2rem;
    padding: 1.6rem;
    border: 0.1rem dashed ${theme.colors.border};
    border-radius: 1.4rem;
    background: ${theme.colors.surface};

    > input {
      width: 100%;
      min-height: 4rem;
      padding: 0 1.2rem;
      border: 0.1rem solid ${theme.colors.border};
      border-radius: 1rem;
      font: inherit;
    }

    ul {
      margin-top: 1.2rem;
      list-style: none;
      display: grid;
      gap: 0.6rem;
      max-height: 28rem;
      overflow-y: auto;
    }

    li button {
      width: 100%;
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 0.9rem 1.2rem;
      border: 0.1rem solid ${theme.colors.border};
      border-radius: 1rem;
      background: transparent;
      color: ${theme.colors.navy};
      font: inherit;
      text-align: left;
      cursor: pointer;

      &[aria-pressed='true'] {
        border-color: ${theme.colors.mintDark};
        background: color-mix(
          in srgb,
          var(--pf-accent, #5cebae) 20%,
          transparent
        );
        font-weight: 700;
      }

      &:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
    }

    p {
      margin-top: 1rem;
      font-size: 1.35rem;
      color: ${theme.colors.textMuted};
    }
  `}
`;

/** Seletor de ícone buscável do editor de link social. */

/** Seletor de ícone buscável do editor de link social. */
export const IconPicker = styled.div`
  ${({ theme }) => css`
    display: grid;
    gap: 0.8rem;
    text-align: left;

    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr));
      gap: 0.6rem;
      max-height: 22rem;
      overflow-y: auto;
      padding: 0.2rem;
    }

    button {
      display: inline-flex;
      align-items: center;
      gap: 0.6rem;
      min-height: 3.8rem;
      padding: 0 0.9rem;
      border: 0.12rem solid ${theme.colors.border};
      border-radius: 1rem;
      background: ${theme.colors.surface};
      color: ${theme.colors.navy};
      font-size: 1.25rem;
      font-weight: 600;
      cursor: pointer;

      svg {
        font-size: 1.7rem;
        flex-shrink: 0;
      }

      &[aria-pressed='true'] {
        border-color: var(--pf-accent, ${theme.colors.mintStrong});
        background: color-mix(
          in srgb,
          var(--pf-accent, #5cebae) 22%,
          var(--pf-bg, #fcfcfc)
        );
      }

      &:hover,
      &:focus-visible {
        border-color: var(--pf-accent, ${theme.colors.mintStrong});
        outline: none;
      }
    }
  `}
`;

/** Foto do card clicável no editor: trocar/remover sem sair do card. */

/** Foto do card clicável no editor: trocar/remover sem sair do card. */
export const CardImageButton = styled.button`
  ${({ theme }) => css`
    position: relative;
    display: block;
    width: 100%;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
    font: inherit;

    img {
      display: block;
    }
    span {
      position: absolute;
      right: 1rem;
      bottom: 1rem;
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      min-height: 3.4rem;
      padding: 0 1.2rem;
      border-radius: ${theme.radii.pill};
      background: ${theme.colors.onMediaBadgeDeep};
      color: ${theme.colors.mint};
      font-size: 1.3rem;
      font-weight: 700;
    }
    &:focus-visible {
      outline: 0.25rem solid ${theme.colors.mintDark};
      outline-offset: -0.25rem;
    }
    &:disabled {
      cursor: wait;
      opacity: 0.75;
    }
  `}
`;

export const PhotoShapeRow = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-wrap: wrap;
    gap: 0.8rem;
    margin-top: 1rem;

    button {
      min-height: 3.8rem;
      padding: 0 1.3rem;
      border: 0.1rem solid ${theme.colors.border};
      border-radius: ${theme.radii.pill};
      background: ${theme.colors.surface};
      color: ${theme.colors.navy};
      font: inherit;
      font-size: 1.35rem;
      font-weight: 700;
      cursor: pointer;
    }
    button[aria-pressed='true'] {
      background: ${theme.colors.mint};
      border-color: ${theme.colors.mintDark};
    }
    button:focus-visible {
      outline: 0.25rem solid ${theme.colors.mintDark};
      outline-offset: 0.2rem;
    }
  `}
`;
