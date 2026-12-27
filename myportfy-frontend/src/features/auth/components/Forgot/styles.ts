import styled, { css } from 'styled-components';
import { IoMailOutline } from 'react-icons/io5';

import { Container as Text } from '../../../../shared/ui/TextComponent/styles';
import {
  divInputStyles,
  errorMessageStyles,
  formButtonStyles,
  formIconStyles,
  formInputStyles,
} from '../../../../shared/ui/styles/form-styles';

export const ForgotContainer = styled.div`
  ${({ theme }) => css`
    ${Text} {
      margin-top: 1.2rem;
      text-align: center;
    }

    a {
      color: ${theme.colors.mintDark};
      font-weight: ${theme.font.weight.bold};
      text-decoration: none;

      &:hover {
        text-decoration: underline;
      }
    }
  `}
`;

export const FormWrap = styled.div``;
export const FormContent = styled.div``;

export const Form = styled.form`
  display: grid;
`;

export const FormH1 = styled.h1`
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

export const DivInput = styled.div<{ $hasError?: boolean }>`
  ${divInputStyles}
`;

export const ErrorMessage = styled.p`
  ${errorMessageStyles}
  margin-bottom: 0.8rem;
  min-height: 2rem;
  text-align: left;
`;

export const EmailIcon = styled(IoMailOutline)`
  ${formIconStyles}
`;

export const FormInput = styled.input`
  ${formInputStyles}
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

export const TextTimer = styled.span`
  ${({ theme }) => css`
    font-size: ${theme.font.sizes.xxsmall};
    text-align: center;
    margin: 0.3rem;
    color: ${theme.colors.textSecondary};
  `}
`;
