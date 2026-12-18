import styled, { css, keyframes } from "styled-components";

const spin = keyframes`
  to { transform: rotate(360deg); }
`;

const pulse = keyframes`
  0%, 100% { opacity: 0.45; }
  50% { opacity: 1; }
`;

export const LoadingContainer = styled.div`
  ${({ theme }) => css`
    top: 0;
    left: 0;
    width: 100%;
    min-height: 100vh;
    display: flex;
    position: fixed;
    z-index: 50;
    align-items: center;
    justify-content: center;
    text-align: center;
    background: ${theme.colors.background};
    padding: ${theme.spacings.medium};
    box-sizing: border-box;
  `}
`;

export const LoadingWrapper = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: ${theme.spacings.small};
    width: min(36rem, 100%);
    padding: ${theme.spacings.large} ${theme.spacings.medium};
    background: ${theme.colors.surface};
    border: 0.1rem solid ${theme.colors.border};
    border-radius: ${theme.radii.medium};
    box-shadow: ${theme.shadows.card};
  `}
`;

export const Logo = styled.img`
  width: 16rem;
  max-width: 80%;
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
    font-family: ${theme.font.family.heading};
    font-size: ${theme.font.sizes.xsmall};
    font-weight: ${theme.font.weight.semibold};
    color: ${theme.colors.navy};
  `}
`;

export const Skeleton = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.8rem;
  width: 100%;
`;

export const SkeletonBar = styled.div<{ $width: string }>`
  ${({ theme, $width }) => css`
    width: ${$width};
    height: 1.2rem;
    border-radius: ${theme.radii.pill};
    background: ${theme.colors.mint};
    animation: ${pulse} 1.4s ease-in-out infinite;

    @media (prefers-reduced-motion: reduce) {
      animation: none;
    }
  `}
`;
