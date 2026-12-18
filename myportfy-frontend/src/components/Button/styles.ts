import styled, { css } from "styled-components";
import { Link as LinkR } from "react-router-dom";
import { Link as Scroll } from "react-scroll";

const buttonStyles = css<{ $background: boolean }>`
  ${({ theme, $background }) => css`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.8rem;
    border-radius: ${theme.radii.pill};
    background: ${$background ? theme.colors.mint : theme.colors.mediumGray};
    white-space: nowrap;
    padding: 1rem 2.2rem;
    margin: 0.5rem;
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.heading};
    font-size: ${theme.font.sizes.xsmall};
    font-weight: ${theme.font.weight.medium};
    border: 0.2rem solid transparent;
    cursor: pointer;
    transition: ${theme.transitions.fast};
    text-decoration: none;

    &:hover:not(:disabled) {
      background: ${$background ? theme.colors.mintStrong : theme.colors.Gray};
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

export const ButtonLink = styled(LinkR)<{ $background: boolean }>`
  ${buttonStyles}
`;

export const ButtonScroll = styled(Scroll)<{ $background: boolean }>`
  ${buttonStyles}
`;

export const Button = styled.button<{ $background: boolean }>`
  ${buttonStyles}
`;

export const Spinner = styled.span`
  ${({ theme }) => css`
    width: 1.6rem;
    height: 1.6rem;
    border-radius: 50%;
    border: 0.25rem solid ${theme.colors.mintDark};
    border-top-color: transparent;
    animation: button-spin 0.7s linear infinite;

    @keyframes button-spin {
      to {
        transform: rotate(360deg);
      }
    }
  `}
`;
