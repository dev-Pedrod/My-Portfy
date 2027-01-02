import styled, { css } from 'styled-components';

export const EditorField = styled.label`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    margin-bottom: 1.4rem;
    font-size: 1.35rem;
    font-weight: 700;
    color: var(--pf-heading-color, ${theme.colors.navy});

    input,
    textarea {
      min-height: 4.4rem;
      padding: 1rem 1.2rem;
      border: 0.15rem solid ${theme.colors.border};
      border-radius: 1rem;
      background: ${theme.colors.surface};
      font-family: inherit;
      font-size: 1.45rem;
      font-weight: 400;
      color: var(--pf-heading-color, ${theme.colors.navy});
      resize: vertical;

      &[aria-invalid='true'] {
        border-color: ${theme.colors.crimson};
      }

      &:focus,
      &:focus-visible {
        outline: none;
        border-color: var(--pf-accent, ${theme.colors.mintStrong});
        box-shadow: 0 0 0 0.3rem ${theme.colors.mintSoft};
      }
    }
  `}
`;

export const FieldError = styled.span`
  ${({ theme }) => css`
    display: block;
    font-size: 1.3rem;
    font-weight: 600;
    line-height: 1.45;
    color: ${theme.colors.crimsonDark};
    overflow-wrap: anywhere;
  `}
`;

export const FieldHint = styled.span`
  ${({ theme }) => css`
    font-size: 1.25rem;
    font-weight: 400;
    color: var(--pf-text, ${theme.colors.textMuted});
    text-align: right;
  `}
`;

export const SectionActions = styled.span`
  display: inline-flex;
  gap: 0.2rem;

  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 3.6rem;
    height: 3.6rem;
    border: none;
    background: none;
    padding: 0;
    border-radius: 0.8rem;
    font-size: 1.3rem;
    color: inherit;
    cursor: pointer;
    opacity: 0.75;

    &:hover:not(:disabled) {
      opacity: 1;
    }

    &:disabled {
      opacity: 0.3;
      cursor: default;
    }
  }
`;

export const ItemEdit = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    gap: 0.8rem;
    margin-top: 1.2rem;

    input,
    textarea {
      width: 100%;
      padding: 0.9rem 1.1rem;
      border: 0.15rem dashed ${theme.colors.border};
      border-radius: 1rem;
      background: transparent;
      font-family: inherit;
      font-size: 1.45rem;
      color: var(--pf-heading-color, ${theme.colors.navy});
      resize: vertical;

      &[aria-invalid='true'] {
        border-color: ${theme.colors.crimson};
      }

      &:focus,
      &:focus-visible {
        outline: none;
        border-color: var(--pf-accent, ${theme.colors.mintStrong});
      }
    }
  `}
`;

export const SmallButton = styled.button`
  ${({ theme }) => css`
    align-self: flex-start;
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    min-height: 3.6rem;
    padding: 0 1.6rem;
    border: 0.15rem solid ${theme.colors.border};
    border-radius: ${theme.radii.pill};
    background: ${theme.colors.surface};
    color: var(--pf-heading-color, ${theme.colors.navy});
    font-size: 1.35rem;
    font-weight: 700;
    cursor: pointer;

    &:hover {
      background: ${theme.colors.mintSoft};
    }
  `}
`;

export const PaletteGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.8rem;
  margin-top: 1.4rem;
`;

export const PaletteButton = styled.button`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: 0.8rem;
    min-height: 4rem;
    padding: 0.6rem 1rem;
    border: 0.15rem solid ${theme.colors.border};
    border-radius: 1.2rem;
    background: ${theme.colors.surface};
    color: ${theme.colors.navy};
    font-size: 1.3rem;
    font-weight: 600;
    text-align: left;
    cursor: pointer;

    &:hover {
      border-color: ${theme.colors.mintDark};
    }

    .dots {
      display: inline-flex;
      flex-shrink: 0;
    }

    .dot {
      width: 1.6rem;
      height: 1.6rem;
      border-radius: 50%;
      border: 0.1rem solid ${theme.colors.border};
      margin-left: -0.5rem;
    }

    .dot:first-child {
      margin-left: 0;
    }
  `}
`;

export const ColorField = styled.label`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: 1rem;
    margin-top: 1.2rem;
    font-size: 1.4rem;
    font-weight: ${theme.font.weight.semibold};
    color: ${theme.colors.navy};

    input[type='color'] {
      width: 4.4rem;
      height: 3.6rem;
      padding: 0.2rem;
      border: 0.15rem solid ${theme.colors.border};
      border-radius: 1rem;
      background: ${theme.colors.surface};
      cursor: pointer;
      flex-shrink: 0;
    }

    input[type='text'] {
      width: 9.5rem;
      margin-left: auto;
      padding: 0.8rem;
      border: 0.15rem solid ${theme.colors.border};
      border-radius: 0.8rem;
      font-size: 1.3rem;
      text-transform: uppercase;
      color: ${theme.colors.navy};
    }
  `}
`;

export const ToggleField = styled.label`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: 1rem;
    margin-top: 1.4rem;
    font-size: 1.4rem;
    font-weight: ${theme.font.weight.semibold};
    color: ${theme.colors.navy};
    cursor: pointer;

    input {
      width: 1.8rem;
      height: 1.8rem;
      accent-color: ${theme.colors.mintDark};
    }
  `}
`;
