import styled, { css } from "styled-components";
import { AiFillCheckCircle } from "react-icons/ai";
import { MdError } from "react-icons/md";

export const MessageContainer = styled.div`
  ${({ theme }) => css`
    display: flex;
    position: fixed;
    bottom: 5rem;
    left: 0;
    z-index: 1000;
    justify-content: flex-start;
    align-items: center;
    width: 100%;
    padding: 1rem;
    background: transparent;
    pointer-events: none;

    @media ${theme.media.lteMedium} {
      bottom: 8rem;
      justify-content: center;
    }
  `}
`;

export const MessageWrapper = styled.div<{ $isSuccess: boolean }>`
  ${({ theme, $isSuccess }) => css`
    display: flex;
    align-items: center;
    gap: 1rem;
    max-width: min(52rem, calc(100vw - 3.2rem));
    border-radius: ${theme.radii.medium};
    padding: 1.2rem 1.6rem;
    border: 0.2rem solid
      ${$isSuccess ? theme.colors.mintDark : theme.colors.crimson};
    border-left-width: 0.8rem;
    background-color: ${theme.colors.surface};
    box-shadow: ${theme.shadows.cardHover};
    pointer-events: auto;
  `}
`;

export const MessageDiv = styled.div`
  display: flex;
  flex-direction: column;
  flex: 1;
`;

export const MessageText = styled.p`
  ${({ theme }) => css`
    color: ${theme.colors.text};
    font-size: ${theme.font.sizes.xsmall};
    overflow-wrap: anywhere;
  `}
`;

export const DivIcon = styled.div`
  display: flex;
  align-items: center;
  flex-shrink: 0;
`;

export const Success = styled(AiFillCheckCircle)`
  ${({ theme }) => css`
    color: ${theme.colors.mintDark};
    width: 2.5rem;
    height: 2.5rem;
  `}
`;

export const Error = styled(MdError)`
  ${({ theme }) => css`
    color: ${theme.colors.crimson};
    width: 2.5rem;
    height: 2.5rem;
  `}
`;

export const CloseButton = styled.button`
  ${({ theme }) => css`
    flex-shrink: 0;
    border: none;
    background: transparent;
    color: ${theme.colors.textMuted};
    font-size: ${theme.font.sizes.medium};
    line-height: 1;
    cursor: pointer;
    padding: 0.4rem;
    border-radius: ${theme.radii.small};

    &:hover {
      color: ${theme.colors.navy};
      background: ${theme.colors.mintSoft};
    }
  `}
`;

export const LoadingBar = styled.div`
  ${({ theme }) => css`
    width: 100%;
    height: 0.2rem;
    margin-top: 0.6rem;
    border-radius: ${theme.radii.pill};
    overflow: hidden;

    &::before {
      content: "";
      display: block;
      width: 100%;
      height: 100%;
      background: ${theme.colors.mintStrong};
      animation: toast-progress 5s linear forwards;
    }

    @keyframes toast-progress {
      100% {
        width: 0;
      }
    }
  `}
`;
