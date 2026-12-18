import styled, { css, keyframes } from "styled-components";

const spin = keyframes`
  to { transform: rotate(360deg); }
`;

export const LoadingContainer = styled.div`
  ${({ theme }) => css`
    position: fixed;
    inset: 0;
    z-index: 50;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: ${theme.spacings.small};
    background: ${theme.colors.background};
  `}
`;

export const Spinner = styled.div`
  ${({ theme }) => css`
    width: 4.4rem;
    height: 4.4rem;
    border-radius: 50%;
    border: 0.5rem solid ${theme.colors.mintSoft};
    border-top-color: ${theme.colors.mintDark};
    animation: ${spin} 0.9s linear infinite;

    @media (prefers-reduced-motion: reduce) {
      animation-duration: 2.4s;
    }
  `}
`;

export const LoadingText = styled.p`
  ${({ theme }) => css`
    margin: 0;
    font-size: ${theme.font.sizes.xsmall};
    color: ${theme.colors.textMuted};
  `}
`;
