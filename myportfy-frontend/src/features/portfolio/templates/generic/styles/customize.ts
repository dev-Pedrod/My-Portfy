import styled, { css } from 'styled-components';

import {
  primaryButtonStyles,
  secondaryButtonStyles,
} from '../../../../../shared/ui/styles/button-styles';

export const CanvasWrap = styled.div`
  ${({ theme }) => css`
    padding: 2.4rem;
    min-width: 0;

    @media ${theme.media.lteMedium} {
      padding: 1.6rem;
    }
  `}
`;

export const Canvas = styled.div<{ $public?: boolean }>`
  ${({ theme, $public }) => css`
    max-width: 108rem;
    margin: 0 auto;
    overflow: hidden;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 2rem;
    background: ${theme.colors.surface};
    box-shadow: ${theme.shadows.cardHover};

    ${
      $public &&
      css`
        /* Landing page: ocupa a tela inteira, sem card/margens. */
        max-width: none;
        margin: 0;
        border: none;
        border-radius: 0;
        box-shadow: none;
        min-height: 100svh;
      `
    }
  `}
`;

export const CustomizePanel = styled.aside`
  ${({ theme }) => css`
    position: sticky;
    top: 6.4rem;
    height: calc(100vh - 6.4rem);
    padding: 2.4rem;
    background: ${theme.colors.surface};
    border-left: 0.1rem solid ${theme.colors.border};
    overflow-y: auto;

    h2 {
      font-size: 1.6rem;
      font-weight: ${theme.font.weight.bold};
    }

    h3 {
      margin-top: 2.8rem;
      font-size: 1.35rem;
      font-weight: ${theme.font.weight.bold};
      color: ${theme.colors.textMuted};
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }

    @media (max-width: 1100px) {
      display: none;
    }

    @media ${theme.media.lteMedium} {
      display: block;
      position: static;
      height: auto;
      border-left: none;
      border-top: 0.1rem solid ${theme.colors.border};
    }
  `}
`;

export const Swatches = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  margin-top: 1.4rem;
`;

export const Swatch = styled.button<{ $color: string; $active?: boolean }>`
  ${({ theme, $color, $active }) => css`
    width: 3.8rem;
    height: 3.8rem;
    border-radius: 50%;
    border: 0.3rem solid
      ${$active ? theme.colors.mintDark : theme.colors.border};
    background: ${$color};
    color: ${theme.colors.onMedia};
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 1.5rem;
    transition: ${theme.transitions.fast};

    &:hover {
      transform: scale(1.08);
    }
  `}
`;

export const FieldRow = styled.label`
  ${({ theme }) => css`
    display: grid;
    gap: 0.6rem;
    margin-top: 1.4rem;
    font-size: 1.4rem;
    font-weight: ${theme.font.weight.semibold};
    color: ${theme.colors.navy};

    select {
      padding: 1.1rem 1.2rem;
      border: 0.2rem solid ${theme.colors.border};
      border-radius: 1.2rem;
      background: ${theme.colors.surface};
      font-size: 1.45rem;
      color: ${theme.colors.navy};
      cursor: pointer;

      &:focus,
      &:focus-visible {
        outline: none;
        border-color: ${theme.colors.mintDark};
        box-shadow: ${theme.shadows.focus};
      }
    }
  `}
`;

export const PanelActions = styled.div`
  display: flex;
  gap: 1rem;
  margin-top: 3.2rem;
`;

export const PanelButton = styled.button<{ $primary?: boolean }>`
  ${({ $primary }) =>
    $primary ? primaryButtonStyles('medium') : secondaryButtonStyles('medium')}
  flex: 1;
  border-radius: 1.2rem;
`;

export const PanelNote = styled.p`
  ${({ theme }) => css`
    margin-top: 1.6rem;
    font-size: 1.3rem;
    line-height: 1.5;
    color: ${theme.colors.textMuted};
  `}
`;

/* ---------- Canvas do portfólio ---------- */
