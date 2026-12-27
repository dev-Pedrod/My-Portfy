import { iconButtonStyles } from '../../../../shared/ui/styles/button-styles';
import styled, { css, keyframes } from 'styled-components';
import { Link as LinkR } from 'react-router-dom';
import { IoPersonCircle } from 'react-icons/io5';
import { IoMdKey } from 'react-icons/io';
import { FaArrowRight } from 'react-icons/fa';

import {
  divInputStyles,
  formButtonStyles,
  formIconStyles,
  formInputStyles,
  formLabelStyles,
} from '../../../../shared/ui/styles/form-styles';

export const LoginContainer = styled.div``;

/** Tremidinha do formulário quando a credencial falha (#594). */
const shake = keyframes`
  0%, 100% { transform: translateX(0); }
  20% { transform: translateX(-0.7rem); }
  40% { transform: translateX(0.6rem); }
  60% { transform: translateX(-0.4rem); }
  80% { transform: translateX(0.3rem); }
`;

export const Form = styled.form<{ $error?: boolean }>`
  display: grid;

  ${({ $error }) =>
    $error &&
    css`
      animation: ${shake} 0.4s ease;

      @media (prefers-reduced-motion: reduce) {
        animation: none;
      }
    `}
`;

export const FormTitle = styled.h1`
  ${({ theme }) => css`
    font-size: 2.6rem;
    font-weight: 800;
    text-align: center;
    color: ${theme.colors.navy};
  `}
`;

export const FormSubtitle = styled.p`
  ${({ theme }) => css`
    margin: 0.8rem 0 2.8rem;
    font-size: 1.45rem;
    text-align: center;
    color: ${theme.colors.textMuted};
  `}
`;

/** Explicação curta acima do widget quando o login pede o desafio (#880). */
export const CaptchaHint = styled.p`
  ${({ theme }) => css`
    margin: 0 0 1.2rem;
    font-size: 1.45rem;
    text-align: center;
    color: ${theme.colors.textMuted};
  `}
`;

export const FormLabel = styled.label`
  ${formLabelStyles}
  font-size: 1.45rem;
`;

export const DivInput = styled.div<{ $hasError?: boolean }>`
  ${divInputStyles}
`;

export const FormInput = styled.input`
  ${formInputStyles}
`;

export const TogglePassword = styled.button`
  ${iconButtonStyles('small')}
  font-size: 1.9rem;
`;

export const ForgotRow = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 1.6rem;
  margin: -0.4rem 0 1.6rem;
`;

/**
 * Erro de credencial numa caixinha suave (#594), não mais texto solto.
 * A mistura do fundo é com a `surface` do tema vigente (#908): com o
 * branco puro literal, o texto `crimsonDark` do escuro (rosa claro)
 * caía sobre fundo quase branco e ficava ilegível.
 */
export const ErrorMessage = styled.p`
  ${({ theme }) => css`
    margin: 0 0 1.6rem;
    padding: 1.2rem 1.6rem;
    border: 0.1rem solid
      color-mix(in srgb, ${theme.colors.crimson} 35%, transparent);
    border-radius: 1.2rem;
    background: color-mix(
      in srgb,
      ${theme.colors.crimson} 7%,
      ${theme.colors.surface}
    );
    color: ${theme.colors.crimsonDark};
    font-size: 1.45rem;
    font-weight: ${theme.font.weight.semibold};
    text-align: center;
  `}
`;

export const ArrowIcon = styled(FaArrowRight)`
  font-size: 1.5rem;
  transition: transform 0.2s ease;
`;

export const FormButton = styled.button`
  ${formButtonStyles}
  width: 100%;
  font-size: 1.6rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.8rem;

  &:hover ${ArrowIcon} {
    transform: translateX(0.3rem);
  }

  @media (prefers-reduced-motion: reduce) {
    &:hover ${ArrowIcon} {
      transform: none;
    }
  }
`;

export const SwitchText = styled.p`
  ${({ theme }) => css`
    margin-top: 2rem;
    font-size: 1.45rem;
    text-align: center;
    color: ${theme.colors.textMuted};
  `}
`;

export const Link = styled(LinkR)`
  ${({ theme }) => css`
    color: ${theme.colors.mintDark};
    font-weight: ${theme.font.weight.bold};
    text-decoration: none;

    &:hover {
      text-decoration: underline;
    }
  `}
`;

export const UsernameIcon = styled(IoPersonCircle)`
  ${formIconStyles}
`;

export const PasswordIcon = styled(IoMdKey)`
  ${formIconStyles}
`;

/** Aviso vindo do redirecionamento (ex.: login para ver a comunidade). */
export const Notice = styled.p`
  ${({ theme }) => css`
    margin: 0 0 2rem;
    padding: 1.2rem 1.6rem;
    border: 0.1rem solid ${theme.colors.mintStrong};
    border-radius: 1.2rem;
    background: ${theme.colors.mintSoft};
    color: ${theme.colors.navy};
    font-size: 1.45rem;
    font-weight: ${theme.font.weight.semibold};
    text-align: center;
  `}
`;
