import styled, { css } from 'styled-components';

// icons
import { IoCloseCircle } from 'react-icons/io5';
import { AiFillCheckCircle, AiOutlineLoading3Quarters } from 'react-icons/ai';
import { MdCancel } from 'react-icons/md';
import { iconButtonStyles } from '../styles/button-styles';

export const Overlay = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 1.6rem;
    background: rgba(0, 0, 0, 0.6);
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    top: 0;
    /* Camada mais alta da aplicação: a confirmação abre por cima de
       qualquer modal aberto (o detalhe da publicação é 100). */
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
    background-color: ${theme.colors.white};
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
    border-bottom: 0.1rem solid ${theme.colors.Gray};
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
  ${({ theme }) => css`
    height: 2.6rem;
    width: 2.6rem;
  `}
`;

export const TopDiv = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    padding: 2rem;
  `}
`;

export const Texts = styled.p`
  ${({ theme }) => css`
    font-size: ${theme.font.sizes.xsmall};
    word-wrap: break-word;
    width: auto;
    height: auto;
    cursor: default;
    white-space: pre-line;
  `}
`;

export const Footer = styled.div`
  ${({ theme }) => css`
    padding: 1rem 1.6rem;
    gap: 0.8rem;
    border-top: 0.1rem solid ${theme.colors.Gray};
    align-items: center;
    display: flex;
    justify-content: flex-end;
  `}
`;

export const Confirm = styled(AiFillCheckCircle)`
  ${({ theme }) => css`
    display: flex;
    color: ${theme.colors.primaryColor_II};
    height: 100%;
    width: 2.8rem;
    cursor: pointer;
  `}
`;

export const Cancel = styled(MdCancel)<{ $disabled?: boolean }>`
  ${({ theme, $disabled }) => css`
    display: flex;
    color: ${theme.colors.secondaryColor};
    height: 100%;
    width: 2.8rem;
    margin: 0 0.5rem;
    cursor: ${$disabled ? 'default' : 'pointer'};
    opacity: ${$disabled ? 0.4 : 1};
  `}
`;

export const Spinner = styled(AiOutlineLoading3Quarters)`
  ${({ theme }) => css`
    display: flex;
    color: ${theme.colors.primaryColor_II};
    height: 2.8rem;
    width: 2.8rem;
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
    color: ${theme.colors.secondaryColor};
    text-align: center;
    margin-bottom: 1rem;
  `}
`;
