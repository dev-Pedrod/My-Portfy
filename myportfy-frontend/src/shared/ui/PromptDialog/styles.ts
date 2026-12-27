import styled, { css } from 'styled-components';

import { IoCloseCircle } from 'react-icons/io5';
import { AiOutlineLoading3Quarters } from 'react-icons/ai';

import { iconButtonStyles } from '../styles/button-styles';

// Mesma casca visual do ConfirmAction (overlay + cartão central),
// com campo de texto no corpo.
export const Overlay = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 1.6rem;
    background: ${theme.colors.overlayBlack};
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    top: 0;
    z-index: 200;
    overflow: visible;
    cursor: default;
  `}
`;

export const ContainerModal = styled.div`
  ${({ theme }) => css`
    position: fixed;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    background-color: ${theme.colors.surface};
    border-radius: 1.6rem;
    width: min(53rem, calc(100vw - 3.2rem));
    max-height: calc(100dvh - 3.2rem);
    overflow-y: auto;
    z-index: 201;
    box-shadow: ${theme.shadows.cardHover};
  `}
`;

export const Header = styled.header`
  ${({ theme }) => css`
    align-items: center;
    border-bottom: 0.1rem solid ${theme.colors.neutral};
    display: flex;
    min-height: 5.6rem;
    justify-content: space-between;
    padding: 0 1rem;
  `}
`;

export const HeaderBtn = styled.button`
  ${iconButtonStyles('medium')}
`;

export const CloseIcon = styled(IoCloseCircle)`
  height: 2.6rem;
  width: 2.6rem;
`;

export const Body = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  padding: 2rem;
`;

export const Label = styled.label`
  ${({ theme }) => css`
    font-size: ${theme.font.sizes.xsmall};
    font-weight: ${theme.font.weight.semibold};
    color: ${theme.colors.navy};
  `}
`;

export const Input = styled.input`
  ${({ theme }) => css`
    width: 100%;
    min-height: 4.4rem;
    padding: 0 1.2rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 1rem;
    background: ${theme.colors.surface};
    color: ${theme.colors.text};
    font: inherit;
    font-size: 1.5rem;
    &:focus {
      outline: 0.2rem solid ${theme.colors.focusRing};
      outline-offset: 0.1rem;
    }
  `}
`;

export const Footer = styled.div`
  ${({ theme }) => css`
    padding: 1rem 1.6rem;
    gap: 0.8rem;
    border-top: 0.1rem solid ${theme.colors.neutral};
    align-items: center;
    display: flex;
    justify-content: flex-end;
  `}
`;

export const CancelButton = styled.button`
  ${({ theme }) => css`
    min-height: 4rem;
    padding: 0 1.6rem;
    border: none;
    border-radius: ${theme.radii.pill};
    background: transparent;
    color: ${theme.colors.textMuted};
    font: inherit;
    font-size: 1.4rem;
    font-weight: ${theme.font.weight.semibold};
    cursor: pointer;
    &:hover {
      background: ${theme.colors.surfaceMuted};
      color: ${theme.colors.navy};
    }
    &:disabled {
      cursor: default;
      opacity: 0.5;
    }
  `}
`;

export const ConfirmButton = styled.button`
  ${({ theme }) => css`
    min-height: 4rem;
    padding: 0 1.6rem;
    border: none;
    border-radius: ${theme.radii.pill};
    background: ${theme.colors.navySurface};
    color: ${theme.colors.onDark};
    font: inherit;
    font-size: 1.4rem;
    font-weight: ${theme.font.weight.semibold};
    cursor: pointer;
    &:disabled {
      cursor: default;
      opacity: 0.5;
    }
  `}
`;

export const Spinner = styled(AiOutlineLoading3Quarters)`
  ${({ theme }) => css`
    color: ${theme.colors.onDark};
    height: 1.8rem;
    width: 1.8rem;
    animation: loop 1s infinite linear;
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

export const ErrorMessage = styled.p`
  ${({ theme }) => css`
    font-size: ${theme.font.sizes.xsmall};
    color: ${theme.colors.crimson};
    text-align: center;
    margin-bottom: 1rem;
  `}
`;
