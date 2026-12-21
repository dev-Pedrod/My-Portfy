import styled, { css } from "styled-components";

export const Button = styled.button<{ $active: boolean }>`
  ${({ theme, $active }) => css`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 4rem;
    height: 4rem;
    border: none;
    border-radius: 999px;
    background: ${$active ? theme.colors.mintSoft : "transparent"};
    color: ${$active ? theme.colors.mintDark : theme.colors.textMuted};
    cursor: pointer;
    font-size: 1.8rem;

    &:hover:not(:disabled),
    &:focus-visible:not(:disabled) {
      background: ${theme.colors.mintSoft};
      color: ${theme.colors.mintDark};
    }

    &:disabled {
      cursor: wait;
      opacity: 0.7;
    }
  `}
`;
