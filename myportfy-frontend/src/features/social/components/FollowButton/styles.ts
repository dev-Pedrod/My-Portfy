import styled, { css } from "styled-components";

export const Button = styled.button<{ $followed?: boolean; $compact?: boolean }>`
  ${({ theme, $followed, $compact }) => css`
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    padding: ${$compact ? "0.6rem 1.2rem" : "0.9rem 1.8rem"};
    border-radius: 999px;
    border: 0.15rem solid ${theme.colors.navy ?? theme.colors.darkBlue};
    background: ${$followed
      ? theme.colors.surface
      : theme.colors.navy ?? theme.colors.darkBlue};
    color: ${$followed
      ? theme.colors.navy ?? theme.colors.darkBlue
      : theme.colors.mint};
    font-family: ${theme.font.family.heading};
    font-size: ${$compact ? "1.3rem" : "1.45rem"};
    font-weight: ${theme.font.weight.semibold};
    cursor: pointer;
    white-space: nowrap;
    transition: background 0.15s ease, color 0.15s ease;

    &:hover:not(:disabled),
    &:focus-visible:not(:disabled) {
      background: ${theme.colors.mintStrong};
      border-color: ${theme.colors.mintStrong};
      color: #ffffff;
    }

    &:disabled {
      opacity: 0.65;
      cursor: wait;
    }
  `}
`;
