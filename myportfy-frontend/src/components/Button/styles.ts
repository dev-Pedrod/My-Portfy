import styled, { css } from "styled-components";
import { Link as LinkR } from "react-router-dom";
import { Link as Scroll } from "react-scroll";

import {
  primaryButtonStyles,
  secondaryButtonStyles,
} from "../../shared/ui/styles/button-styles";

const buttonStyles = css<{ $background: boolean }>`
  ${({ $background }) =>
    $background ? primaryButtonStyles("medium") : secondaryButtonStyles("medium")}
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
    flex-shrink: 0;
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
