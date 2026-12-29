import styled, { css } from 'styled-components';

// components
import { Container as Text } from '../../../../shared/ui/TextComponent/styles';
import {
  iconButtonStyles,
  primaryButtonStyles,
  secondaryButtonStyles,
} from '../../../../shared/ui/styles/button-styles';

// icons
import { BsCardImage } from 'react-icons/bs';
import { FaTrash } from 'react-icons/fa';

export const PostForm = styled.form`
  ${({ theme }) => css`
    background: ${theme.colors.surface};
    /* Topo colado na linha do título (#1042): a barra de
       formatação abre o formulário sem respiro extra. */
    padding: 0 2rem 2rem;

    @media ${theme.media.lteMedium} {
      padding: 0 1.6rem 1.6rem;
    }
    cursor: default;
    border-radius: 0 0 1.5rem 1.5rem;
  `}
`;

export const Inputs = styled.input`
  ${({ theme }) => css`
    /* Título discreto: só a linhazinha, sem caixa nem borda verde. */
    border: none;
    border-bottom: 0.1rem solid ${theme.colors.border};
    border-radius: 0;
    background: transparent;
    color: ${theme.colors.navy};
    font-size: 1.6rem;
    font-weight: 600;
    height: 4.4rem;
    width: 100%;
    outline: none;
    padding: 0;
    transition: 0.2s;

    &:focus,
    &:focus-visible {
      outline: none;
      border-bottom-color: ${theme.colors.navy};
      box-shadow: none;
    }
  `}
`;

export const ErrorMessage = styled.p`
  ${({ theme }) => css`
    font-size: ${theme.font.sizes.xxsmall};
    color: ${theme.colors.crimson};
    text-align: center;
    margin-bottom: 1rem;
  `}
`;

export const ErrorBox = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
  margin-bottom: 1rem;

  ${ErrorMessage} {
    margin-bottom: 0;
  }
`;

export const ResendButton = styled.button`
  ${secondaryButtonStyles('medium')}
`;

/**
 * Aviso amarelo da publicação vazia (#1042): pílula no tom de
 * alerta do tema com o texto em navy — aviso, não erro (o erro
 * segue no ErrorMessage vermelho).
 */
export const WarningNotice = styled.p`
  ${({ theme }) => css`
    background: ${theme.colors.warningSurface};
    color: ${theme.colors.navy};
    border-radius: 1rem;
    padding: 1rem 1.2rem;
    font-size: 1.4rem;
    text-align: center;
    margin-bottom: 1rem;
  `}
`;
