import styled, { css } from 'styled-components';
import { AiOutlineLoading3Quarters } from 'react-icons/ai';
import { IoCloseCircle } from 'react-icons/io5';

import { iconButtonStyles } from './button-styles';

/** Primitivos compartilhados de modal/editor. */
export const HeaderBtn = styled.button`
  ${iconButtonStyles('medium')}
`;

export const CloseIcon = styled(IoCloseCircle)`
  ${({ theme }) => css`
    height: 2.6rem;
    width: 2.6rem;
  `}
`;

export const LoadingDiv = styled.div`
  ${({ theme }) => css`
    display: flex;
    gap: 1rem;
    border: none;
    border-radius: 5rem;
    align-items: center;
    justify-content: center;
    background: ${theme.colors.surfaceMuted};
    min-height: 4.4rem;
    margin-left: auto;
    padding: 0 1.6rem;
    width: auto;

    @media ${theme.media.lteMedium} {
      max-width: 13rem;
    }
  `}
`;

export const LoadingText = styled.p`
  ${({ theme }) => css`
    font-size: ${theme.font.sizes.xsmall};
    color: ${theme.colors.textSecondary};
    word-wrap: break-word;
    width: auto;

    @media ${theme.media.lteMedium} {
      font-size: ${theme.font.sizes.xxsmall};
    }
  `}
`;

export const Loading = styled(AiOutlineLoading3Quarters)`
  ${({ theme }) => css`
    color: ${theme.colors.textSecondary};
    animation: loop 1s infinite linear;
    margin-top: 0.2rem;
    width: 2rem;
    height: 2rem;
    justify-content: center;
    align-items: center;

    @keyframes loop {
      from {
        transform: rotate(0deg);
      }
      to {
        transform: rotate(360deg);
      }
    }
  `}
`;
