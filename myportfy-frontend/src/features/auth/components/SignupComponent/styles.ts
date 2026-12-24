import { iconButtonStyles } from '../../../../shared/ui/styles/button-styles';
import styled, { css } from 'styled-components';
import { Link as LinkR } from 'react-router-dom';
import { IoPersonCircle, IoMailOutline } from 'react-icons/io5';
import { IoMdKey, IoMdPerson, IoMdCalendar } from 'react-icons/io';
import { GiPerson } from 'react-icons/gi';
import { FaLock, FaLockOpen } from 'react-icons/fa';

import {
  divInputStyles,
  errorMessageStyles,
  formButtonStyles,
  formIconStyles,
  formInputStyles,
  formLabelStyles,
} from '../../../../shared/ui/styles/form-styles';

export const SignupContainer = styled.div``;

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
    margin: 0.8rem 0 2.4rem;
    font-size: 1.45rem;
    text-align: center;
    color: ${theme.colors.textMuted};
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
  margin-bottom: 0.8rem;
`;

export const FormInput = styled.input`
  ${formInputStyles}
`;

export const FormSelect = styled.select`
  ${formInputStyles}
  cursor: pointer;
`;

export const FormOption = styled.option`
  ${({ theme }) => css`
    background-color: ${theme.colors.white};
    font-size: ${theme.font.sizes.small};
  `}
`;

export const FormButton = styled.button`
  ${formButtonStyles}
  width: 100%;
  margin-top: 1.2rem;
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

/** Cadeado da senha animada (#586): aberto enquanto incompleta. */
export const LockOpenIcon = styled(FaLockOpen)`
  ${formIconStyles}
`;

/** Cadeado fechado e verde quando a senha fica forte (#586). */
export const LockClosedIcon = styled(FaLock)`
  ${formIconStyles}
  color: ${({ theme }) => theme.colors.mintDark};
`;

export const EmailIcon = styled(IoMailOutline)`
  ${formIconStyles}
`;

export const Personicon = styled(IoMdPerson)`
  ${formIconStyles}
`;

export const CalendarIcon = styled(IoMdCalendar)`
  ${formIconStyles}
`;

export const GenderIcon = styled(GiPerson)`
  ${formIconStyles}
`;

export const ErrorMessage = styled.p`
  ${errorMessageStyles}
  margin-bottom: 0.4rem;
  min-height: 1.6rem;
  text-align: left;
`;

/** Estado da disponibilidade do username (#588), fora do erro de campo. */
export const AvailabilityHint = styled.p<{
  $state: 'available' | 'taken' | 'checking';
}>`
  ${({ theme, $state }) => css`
    font-size: ${theme.font.sizes.xxsmall};
    font-weight: ${theme.font.weight.semibold};
    color: ${
      $state === 'available'
        ? theme.colors.mintDark
        : $state === 'taken'
          ? theme.colors.crimsonDark
          : theme.colors.textMuted
    };
    margin-bottom: 0.4rem;
    min-height: 1.6rem;
    text-align: left;
  `}
`;

export const PWDRequisiteDiv = styled.div`
  ${({ theme }) => css`
    color: ${theme.colors.black};
  `}
`;

export const TogglePassword = styled.button`
  ${iconButtonStyles('small')}
  font-size: 1.9rem;
`;
