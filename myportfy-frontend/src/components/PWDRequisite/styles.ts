import styled, { css } from "styled-components";

export const PWDContainer = styled.ul`
  ${({ theme }) => css`
    color: ${theme.colors.text};
    margin-top: -2.5rem;
    margin-bottom: 2.5rem;
    margin-left: 2rem;
    text-align: start;
  `}
`;

export const Flags = styled.li<{ $isValid: boolean }>`
  ${({ theme, $isValid }) => css`
    margin-bottom: 0.5rem;
    font-weight: ${theme.font.weight.bold};
    font-size: ${theme.font.sizes.xxsmall};
    color: ${$isValid ? theme.colors.mintDark : theme.colors.crimson};
  `}
`;
