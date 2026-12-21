import styled, { css, keyframes } from "styled-components";

const trayIn = keyframes`
  from { opacity: 0; transform: translateY(0.6rem) scale(0.96); }
  to { opacity: 1; transform: translateY(0) scale(1); }
`;

export const Wrap = styled.span`
  position: relative;
  display: inline-flex;
  align-items: center;
`;

export const MainButton = styled.button<{ $compact?: boolean }>`
  ${({ theme, $compact }) => css`
    display: inline-flex;
    min-width: ${$compact ? "3.2rem" : "4rem"};
    height: ${$compact ? "3.2rem" : "4rem"};
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    padding: 0 ${$compact ? "0.8rem" : "1rem"};
    border: none;
    border-radius: ${theme.radii.pill};
    background: transparent;
    color: ${theme.colors.textMuted};
    font-size: 1.35rem;
    font-weight: ${theme.font.weight.bold};
    cursor: pointer;
    transition: ${theme.transitions.fast};
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;
    user-select: none;
    -webkit-user-select: none;

    &:hover {
      background: ${theme.colors.mintSoft};
    }
    &:focus-visible {
      outline: 0.25rem solid ${theme.colors.focusRing};
      outline-offset: 0.1rem;
    }
    &:disabled {
      cursor: default;
      opacity: 0.6;
    }
  `}
`;

export const Tray = styled.span`
  ${({ theme }) => css`
    position: absolute;
    bottom: calc(100% + 0.4rem);
    left: 0;
    z-index: 95;
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    padding: 0.5rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: ${theme.radii.pill};
    background: ${theme.colors.surface};
    box-shadow: ${theme.shadows.cardHover};
    animation: ${trayIn} 140ms ease-out;

    /* Ponte invisível: o mouse atravessa o vão até a bandeja sem
       disparar mouseleave e fechar no caminho. */
    &::after {
      content: "";
      position: absolute;
      left: 0;
      right: 0;
      top: 100%;
      height: 0.8rem;
    }
  `}
`;

export const Option = styled.button`
  ${({ theme }) => css`
    position: relative;
    display: inline-flex;
    width: 4rem;
    height: 4rem;
    align-items: center;
    justify-content: center;
    border: none;
    border-radius: 50%;
    background: transparent;
    cursor: pointer;
    transition: transform 120ms ease, background 120ms ease;

    &:hover,
    &:focus-visible {
      background: ${theme.colors.mintSoft};
      transform: translateY(-0.3rem) scale(1.18);
    }
    &:focus-visible {
      outline: 0.25rem solid ${theme.colors.focusRing};
      outline-offset: 0.2rem;
    }
    &[aria-pressed="true"] {
      background: ${theme.colors.mintSoft};
      box-shadow: inset 0 0 0 0.15rem ${theme.colors.mintStrong};
    }

    /* Rótulo da reação acima do ícone, como no LinkedIn. */
    &::after {
      content: attr(data-label);
      position: absolute;
      bottom: calc(100% + 0.6rem);
      left: 50%;
      transform: translateX(-50%);
      padding: 0.3rem 0.8rem;
      border-radius: ${theme.radii.pill};
      background: ${theme.colors.mintSoft};
      color: ${theme.colors.mintDark};
      border: 0.1rem solid ${theme.colors.border};
      font-size: 1.2rem;
      font-weight: ${theme.font.weight.bold};
      white-space: nowrap;
      opacity: 0;
      pointer-events: none;
      transition: opacity 120ms ease;
    }
    &:hover::after,
    &:focus-visible::after {
      opacity: 1;
    }
  `}
`;
