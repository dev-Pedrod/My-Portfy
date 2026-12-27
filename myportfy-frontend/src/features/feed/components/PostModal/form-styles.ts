import styled, { css } from 'styled-components';

// components
import { Container as Text } from '../../../../shared/ui/TextComponent/styles';
import {
  chipButtonStyles,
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
    padding: 1.2rem 2rem 2rem;

    @media ${theme.media.lteMedium} {
      padding: 1.2rem 1.6rem 1.6rem;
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

export const TextArea = styled.textarea`
  ${({ theme }) => css`
    padding: 1rem;
    border: 0.1rem solid ${theme.colors.neutral};
    border-radius: 0.5rem;
    color: ${theme.colors.textStrong};
    font-size: ${theme.font.sizes.xsmall};
    height: 18rem;
    outline: 0;
    resize: none;
    width: 100%;
    transition: 0.2s;

    &:focus,
    &:focus-visible {
      outline: none;
      border-color: ${theme.colors.mintDark};
      box-shadow: ${theme.shadows.focus};
    }

    @media ${theme.media.lteMedium} {
      max-height: 25rem;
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

export const CategoryFieldset = styled.fieldset`
  border: 0;
  margin: 0;
  padding: 0;
  margin-top: 1.2rem;
`;

export const CategoryLegend = styled.legend`
  ${({ theme }) => css`
    color: ${theme.colors.textMuted};
    font-size: ${theme.font.sizes.small};
    margin-bottom: 0.5rem;
    padding: 0;
  `}
`;

export const CategoryChips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
`;

export const CategoryChip = styled.button<{ $selected: boolean }>`
  ${({ $selected }) => chipButtonStyles($selected)}
`;

/**
 * Linha do contador de visualizações no editor (#853): texto à
 * esquerda com o estado atual em destaque e o olhinho à direita;
 * tocar abre o painel de três estados. Alvo de toque confortável
 * no celular (≥44px).
 */
export const ViewVisibilityRow = styled.button`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: 0.8rem;
    width: 100%;
    min-height: 4.4rem;
    margin-top: 1.2rem;
    padding: 0.8rem 0.4rem;
    border: none;
    border-top: 0.1rem solid ${theme.colors.border};
    background: transparent;
    color: ${theme.colors.textMuted};
    font: inherit;
    font-size: 1.4rem;
    text-align: left;
    cursor: pointer;

    strong {
      color: ${theme.colors.navy};
      font-weight: ${theme.font.weight.semibold};
    }

    svg {
      flex: none;
      margin-left: auto;
      color: ${theme.colors.mintDark};
    }

    &:hover {
      color: ${theme.colors.navy};
    }
  `}
`;
