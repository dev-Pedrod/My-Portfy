import styled, { css } from 'styled-components';
import { Link } from 'react-router-dom';

import {
  divInputStyles,
  errorMessageStyles,
  formButtonStyles,
  formInputStyles,
  formLabelStyles,
} from '../../../../shared/ui/styles/form-styles';
import {
  iconButtonStyles,
  secondaryButtonStyles,
} from '../../../../shared/ui/styles/button-styles';

export const Form = styled.form`
  display: grid;
`;

export const FormLabel = styled.label`
  ${formLabelStyles}
  font-size: 1.45rem;
`;

export const DivInput = styled.div<{ $hasError?: boolean }>`
  ${divInputStyles}
  margin-bottom: 0.8rem;
`;

export const FormInput = styled.input`
  ${formInputStyles}
`;

export const FormSelect = styled.select`
  ${formInputStyles}
  cursor: pointer;
`;

/** Área de texto dos formulários da conta (hoje, a biografia #1045). */
export const FormTextarea = styled.textarea`
  ${formInputStyles}
  font-family: inherit;
  line-height: 1.5;
  resize: vertical;
  min-height: 9.6rem;
`;

export const TogglePassword = styled.button`
  ${iconButtonStyles('small')}
  font-size: 1.9rem;
`;

export const ErrorMessage = styled.p`
  ${errorMessageStyles}
  margin: 0 0 0.8rem;
  min-height: 1.6rem;
  text-align: left;
`;

export const FormError = styled.p`
  ${({ theme }) => css`
    margin: 0 0 1.6rem;
    padding: 1.2rem 1.6rem;
    border: 0.1rem solid ${theme.colors.crimson};
    border-radius: 1.2rem;
    background: ${theme.colors.formErrorSurface};
    color: ${theme.colors.crimsonDark};
    font-size: 1.45rem;
    font-weight: ${theme.font.weight.semibold};
  `}
`;

export const SuccessMessage = styled.p`
  ${({ theme }) => css`
    margin: 0 0 1.6rem;
    padding: 1.2rem 1.6rem;
    border: 0.1rem solid ${theme.colors.mintStrong};
    border-radius: 1.2rem;
    background: ${theme.colors.mintSoft};
    color: ${theme.colors.navy};
    font-size: 1.45rem;
    font-weight: ${theme.font.weight.semibold};
  `}
`;

/**
 * Largura cheia em qualquer viewport (#1105): com
 * `justify-self: start` a largura seguia o rótulo, e o rótulo do
 * envio ("Enviando...", "Alterando...", "Salvando...") é mais
 * curto que o de repouso, então o botão encolhia no meio do envio
 * ao lado do botão irmão, que já ocupa a largura cheia da grade.
 * Largura cheia sempre: é o comportamento que o mobile (≤480px)
 * já tinha e a geometria fica idêntica nos dois estados.
 */
export const PrimaryButton = styled.button`
  ${formButtonStyles}
  width: 100%;
`;

export const SecondaryButton = styled.button`
  ${secondaryButtonStyles('large')}
`;

/** Ação destrutiva (zona de perigo): contorno e texto em vermelho. */
export const DangerButton = styled.button`
  ${({ theme }) => css`
    justify-self: start;
    padding: 1rem 2rem;
    border: 0.1rem solid ${theme.colors.crimson};
    border-radius: 0.8rem;
    background: transparent;
    color: ${theme.colors.crimson};
    font-family: ${theme.font.family.heading};
    font-size: ${theme.font.sizes.small};
    font-weight: ${theme.font.weight.semibold};
    cursor: pointer;
    transition:
      background-color 0.2s,
      color 0.2s;

    &:hover:not(:disabled) {
      background: ${theme.colors.crimson};
      color: ${theme.colors.onDark};
    }

    &:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }

    @media (max-width: 480px) {
      width: 100%;
    }
  `}
`;
