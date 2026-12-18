import { css } from "styled-components";

/**
 * Peças compartilhadas dos formulários (login, cadastro, esqueci a
 * senha e nova senha): mesmo foco, erro e estados de botão em todos,
 * mantendo a identidade clara com menta e navy.
 */

export const formLabelStyles = css`
  ${({ theme }) => css`
    text-align: start;
    margin-bottom: 0.8rem;
    font-family: ${theme.font.family.heading};
    font-size: ${theme.font.sizes.small};
    font-weight: ${theme.font.weight.medium};
    color: ${theme.colors.navy};
  `}
`;

export const divInputStyles = css<{
  $hasError?: boolean;
  $borderColor?: string;
}>`
  ${({ theme, $hasError, $borderColor }) => css`
    align-items: center;
    display: flex;
    background: ${theme.colors.surface};
    margin-bottom: 3rem;
    padding: 1rem;
    border: 0.2rem solid
      ${$hasError
        ? theme.colors.crimson
        : ($borderColor ?? theme.colors.border)};
    border-radius: ${theme.radii.pill};
    width: 100%;
    transition: ${theme.transitions.fast};

    &:focus-within {
      border-color: ${$hasError ? theme.colors.crimson : theme.colors.mintDark};
      box-shadow: ${theme.shadows.focus};
    }
  `}
`;

export const formInputStyles = css`
  ${({ theme }) => css`
    width: 100%;
    min-width: 0;
    outline: none;
    border: none;
    background: transparent;
    color: ${theme.colors.text};
    border-radius: 0 ${theme.radii.pill} ${theme.radii.pill} 0;
    font-size: ${theme.font.sizes.small};

    &::placeholder {
      color: ${theme.colors.textMuted};
    }

    &:disabled {
      color: ${theme.colors.disabledText};
      cursor: not-allowed;
    }
  `}
`;

export const formButtonStyles = css`
  ${({ theme }) => css`
    background: ${theme.colors.mint};
    padding: ${theme.spacings.xsmall} ${theme.spacings.large};
    border: 0.2rem solid transparent;
    border-radius: ${theme.radii.pill};
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.heading};
    font-size: ${theme.font.sizes.small};
    font-weight: ${theme.font.weight.medium};
    cursor: pointer;
    transition: ${theme.transitions.fast};

    &:hover:not(:disabled) {
      background: ${theme.colors.mintStrong};
    }

    &:active:not(:disabled) {
      transform: translateY(0.1rem);
    }

    &:focus-visible {
      outline: 0.3rem solid ${theme.colors.focusRing};
      outline-offset: 0.2rem;
    }

    &:disabled {
      background: ${theme.colors.disabledBackground};
      color: ${theme.colors.disabledText};
      cursor: not-allowed;
    }
  `}
`;

export const errorMessageStyles = css`
  ${({ theme }) => css`
    font-size: ${theme.font.sizes.xxsmall};
    font-weight: ${theme.font.weight.semibold};
    color: ${theme.colors.crimsonDark};
    text-align: center;
  `}
`;

export const formIconStyles = css`
  ${({ theme }) => css`
    height: 3rem;
    width: 3rem;
    flex-shrink: 0;
    color: ${theme.colors.navy};
    margin-right: 1rem;
  `}
`;
