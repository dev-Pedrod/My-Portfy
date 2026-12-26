import styled, { css } from 'styled-components';
import { IoMdKey } from 'react-icons/io';

import {
  divInputStyles,
  errorMessageStyles,
  formButtonStyles,
  formIconStyles,
  formInputStyles,
  formLabelStyles,
} from '../../../../shared/ui/styles/form-styles';

export const ResetContainer = styled.div``;
export const FormWrap = styled.div``;
export const FormContent = styled.div``;

export const Form = styled.form`
  display: grid;
`;

export const FormH1 = styled.h1`
  ${({ theme }) => css`
    margin-bottom: 2.8rem;
    font-size: 2.6rem;
    font-weight: 800;
    text-align: center;
    color: ${theme.colors.navy};
  `}
`;

export const FormLabel = styled.label`
  ${formLabelStyles}
  font-size: 1.45rem;
`;

export const DivInput = styled.div<{
  $hasError?: boolean;
  $borderColor?: string;
}>`
  ${divInputStyles}
`;

export const PasswordIcon = styled(IoMdKey)`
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

export const ErrorMessage = styled.p`
  ${errorMessageStyles}
`;
