import styled, { css } from 'styled-components';

export const Library = styled.div`
  ${({ theme }) => css`
    display: grid;
    gap: 1.2rem;
    margin-top: 1.2rem;
    min-width: 0;

    > * {
      min-width: 0;
    }
    font-family: ${theme.font.family.body};
    color: ${theme.colors.navy};
  `}
`;

export const Search = styled.label`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: 0.8rem;
    min-height: 4.4rem;
    padding: 0 1.2rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 1.2rem;
    background: ${theme.colors.background};
    color: ${theme.colors.textMuted};

    input {
      flex: 1;
      min-width: 0;
      border: none;
      outline: none;
      background: transparent;
      font: inherit;
      font-size: 1.45rem;
      color: ${theme.colors.navy};
    }

    &:focus-within {
      border-color: ${theme.colors.mintStrong};
      box-shadow: 0 0 0 0.3rem ${theme.colors.mintSoft};
    }
  `}
`;

export const Categories = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;

    button {
      min-height: 3.6rem;
      padding: 0.4rem 1.1rem;
      border: 0.1rem solid ${theme.colors.border};
      border-radius: 999px;
      background: ${theme.colors.surface};
      color: ${theme.colors.navy};
      font-family: ${theme.font.family.heading};
      font-size: 1.3rem;
      font-weight: ${theme.font.weight.semibold};
      cursor: pointer;

      &[aria-pressed='true'] {
        background: ${theme.colors.mint};
        border-color: ${theme.colors.mintStrong};
      }

      &:focus-visible {
        outline: 0.3rem solid ${theme.colors.focusRing};
        outline-offset: 0.2rem;
      }
    }
  `}
`;

export const Hint = styled.p`
  ${({ theme }) => css`
    font-size: 1.3rem;
    line-height: 1.45;
    color: ${theme.colors.textMuted};
  `}
`;

export const Empty = styled.p`
  ${({ theme }) => css`
    padding: 1.6rem;
    border: 0.2rem dashed ${theme.colors.border};
    border-radius: 1.2rem;
    font-size: 1.4rem;
    color: ${theme.colors.textMuted};
    text-align: center;
  `}
`;

export const PresetList = styled.ul`
  display: grid;
  gap: 1rem;
  list-style: none;
`;

export const PresetCard = styled.li<{ $disabled?: boolean }>`
  ${({ theme, $disabled }) => css`
    display: flex;
    align-items: stretch;
    gap: 0.8rem;
    min-width: 0;
    overflow: hidden;
    padding: 1rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 1.6rem;
    background: ${theme.colors.surface};
    opacity: ${$disabled ? 0.55 : 1};
    cursor: ${$disabled ? 'default' : 'grab'};

    &:hover {
      border-color: ${theme.colors.mintStrong};
    }

    .grip {
      align-self: center;
      touch-action: none;
      padding: 1rem 0.4rem;
      color: ${theme.colors.textMuted};
      flex: none;
    }
  `}
`;

/** Miniatura em wireframe: barras/cards/etiquetas na identidade menta/navy. */
export const PresetInfo = styled.div`
  ${({ theme }) => css`
    flex: 1;
    min-width: 0;
    display: grid;
    gap: 0.2rem;
    align-content: start;

    strong {
      font-family: ${theme.font.family.heading};
      font-size: 1.45rem;
    }

    small {
      font-size: 1.2rem;
      font-weight: ${theme.font.weight.bold};
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: ${theme.colors.mintDark};
    }

    p {
      font-size: 1.3rem;
      line-height: 1.4;
      color: ${theme.colors.textMuted};
    }

    em {
      font-size: 1.25rem;
      font-style: normal;
      color: ${theme.colors.crimsonDark};
    }
  `}
`;

export const AddButton = styled.button`
  ${({ theme }) => css`
    flex: none;
    align-self: center;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 4.4rem;
    height: 4.4rem;
    border: none;
    border-radius: 50%;
    background: ${theme.colors.mint};
    color: ${theme.colors.navy};
    font-size: 1.6rem;
    cursor: pointer;

    &:hover:not(:disabled) {
      background: ${theme.colors.mintStrong};
    }

    &:disabled {
      background: ${theme.colors.disabledBackground};
      color: ${theme.colors.disabledText};
      cursor: default;
    }

    &:focus-visible {
      outline: 0.3rem solid ${theme.colors.focusRing};
      outline-offset: 0.2rem;
    }
  `}
`;

export const GroupTitle = styled.h3`
  ${({ theme }) => css`
    font-family: ${theme.font.family.heading};
    font-size: 1.4rem;
    color: ${theme.colors.navy};
    margin-top: 0.6rem;
  `}
`;

/** Miniatura real do preset: conteúdo dele em escala, só no cliente. */

export { Preview, Thumb } from './preview-styles';
