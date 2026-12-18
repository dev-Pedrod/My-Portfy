import styled, { css } from "styled-components";
import { Link as LinkR } from "react-router-dom";
import { IoPersonCircle } from "react-icons/io5";
import { IoMdKey } from "react-icons/io";

import {
  divInputStyles,
  errorMessageStyles,
  formButtonStyles,
  formIconStyles,
  formInputStyles,
  formLabelStyles,
} from "../../assets/styles/form-styles";

export const LoginContainer = styled.div``;

export const Form = styled.form`
  display: grid;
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
  ${({ theme }) => css`
    display: inline-flex;
    padding: 0.6rem;
    border: none;
    border-radius: 0.8rem;
    background: transparent;
    color: ${theme.colors.textMuted};
    font-size: 1.9rem;
    cursor: pointer;

    &:hover {
      color: ${theme.colors.mintDark};
    }
  `}
`;

export const ForgotRow = styled.div`
  display: flex;
  justify-content: flex-end;
  margin: -0.4rem 0 1.6rem;
`;

export const ErrorMessage = styled.p`
  ${errorMessageStyles}
  margin-bottom: 0.8rem;
  min-height: 2rem;
  text-align: left;
`;

export const FormButton = styled.button`
  ${formButtonStyles}
  width: 100%;
  font-size: 1.6rem;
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
