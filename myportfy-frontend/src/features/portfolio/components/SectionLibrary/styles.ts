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
export const Preview = styled.div`
  ${({ theme }) => css`
    flex: none;
    width: 6rem;
    min-height: 6.4rem;
    padding: 0.8rem;
    border-radius: 1rem;
    background: ${theme.colors.mintSoft};
    display: grid;
    gap: 0.5rem;
    align-content: start;

    span {
      display: block;
      border-radius: 0.4rem;
      background: ${theme.colors.mintStrong};
    }

    &[data-preview='text'] span {
      height: 0.7rem;
      &:nth-child(1) {
        width: 55%;
        height: 1rem;
        background: ${theme.colors.navy};
      }
      &:nth-child(2) {
        width: 100%;
      }
      &:nth-child(3) {
        width: 85%;
      }
      &:nth-child(4) {
        width: 65%;
      }
    }

    &[data-preview='cards'] {
      grid-template-columns: 1fr 1fr;
      span {
        height: 2.2rem;
        &:nth-child(1) {
          grid-column: 1 / -1;
          height: 1rem;
          width: 55%;
          background: ${theme.colors.navy};
        }
        &:nth-child(4) {
          display: none;
        }
      }
    }

    &[data-preview='chips'] {
      grid-template-columns: repeat(3, 1fr);
      span {
        height: 1.4rem;
        border-radius: 999px;
        &:nth-child(1) {
          grid-column: 1 / -1;
          height: 1rem;
          width: 55%;
          border-radius: 0.4rem;
          background: ${theme.colors.navy};
        }
      }
    }

    &[data-preview='list'] span {
      height: 1.1rem;
      &:nth-child(1) {
        width: 55%;
        height: 1rem;
        background: ${theme.colors.navy};
      }
    }

    &[data-preview='social'] {
      grid-template-columns: repeat(4, 1fr);
      span {
        height: 1.8rem;
        border-radius: 50%;
        &:nth-child(1) {
          grid-column: 1 / -1;
          height: 1rem;
          width: 55%;
          border-radius: 0.4rem;
          background: ${theme.colors.navy};
        }
      }
    }
  `}
`;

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
export const Thumb = styled.div`
  ${({ theme }) => css`
    flex: none;
    width: 8.4rem;
    min-height: 6.4rem;
    max-height: 9rem;
    overflow: hidden;
    padding: 0.7rem;
    border-radius: 1rem;
    background: ${theme.colors.mintSoft};
    display: grid;
    gap: 0.35rem;
    align-content: start;
    font-size: 0.85rem;
    line-height: 1.25;
    color: ${theme.colors.navy};

    strong {
      font-family: ${theme.font.family.heading};
      font-size: 1rem;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    p {
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
      color: ${theme.colors.textMuted};
    }
    span {
      background: ${theme.colors.surface};
      border: 0.1rem solid ${theme.colors.mint};
      border-radius: 0.5rem;
      padding: 0.2rem 0.4rem;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    &[data-block='DIVIDER'] p {
      border-top: 0.2rem solid ${theme.colors.mintStrong};
      padding-top: 0.4rem;
    }
    &[data-block='CTA'] p {
      background: ${theme.colors.mint};
      border-radius: 999px;
      text-align: center;
      padding: 0.3rem;
      color: ${theme.colors.navy};
      font-weight: 700;
    }
  `}
`;
