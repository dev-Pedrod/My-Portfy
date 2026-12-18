import styled, { css } from "styled-components";
import { Link as LinkR } from "react-router-dom";

// icons
import { IoPersonCircle, IoMailOutline } from "react-icons/io5";
import { IoMdKey, IoMdPerson, IoMdCalendar } from "react-icons/io";
import { GiPerson } from "react-icons/gi";

// components
import { Title } from "../Heading/styles";
import { Container as Text } from "../TextComponent/styles";
import {
  divInputStyles,
  errorMessageStyles,
  formButtonStyles,
  formIconStyles,
  formInputStyles,
  formLabelStyles,
} from "../../assets/styles/form-styles";

export const SignupContainer = styled.div`
  ${({ theme }) => css`
    color: ${theme.colors.black};

    ${Title} {
      text-align: center;
      margin-top: 3rem;
    }

    ${Text} {
      color: ${theme.colors.mintDark};
      text-decoration: underline ${theme.colors.mintDark};
      font-size: ${theme.font.sizes.xxsmall};
      font-weight: ${theme.font.weight.bold};
    }
  `}
`;

export const FormWrap = styled.div`
  ${({ theme }) => css`
    height: 100%;
    width: 100%;
    display: flex;
    flex-direction: column;

    @media ${theme.media.lteMedium} {
      height: 80%;
    }
  `}
`;

export const FormContent = styled.div`
  ${({ theme }) => css`
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: center;

    @media ${theme.media.lteMedium} {
      padding: 1rem;
    }
  `}
`;

export const Form = styled.form`
  ${({ theme }) => css`
    max-width: 40rem;
    height: auto;
    width: 100%;
    display: grid;
    margin: 0 auto;
    padding: 3rem 5rem;

    @media ${theme.media.lteMedium} {
      padding: 3rem 3rem;
    }
  `}
`;

export const FormLabel = styled.label`
  ${formLabelStyles}
`;

export const DivInput = styled.div<{
  $hasError?: boolean;
  $borderColor?: string;
}>`
  ${divInputStyles}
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
`;

export const DivLinks = styled.div`
  ${({ theme }) => css`
    display: flex;
    margin-top: 0.8rem;
    justify-content: space-evenly;
  `}
`;

export const Link = styled(LinkR)`
  ${({ theme }) => css`
    text-decoration: none;
    align-items: center;
    text-align: center;
  `}
`;

export const UsernameIcon = styled(IoPersonCircle)`
  ${formIconStyles}
`;

export const PasswordIcon = styled(IoMdKey)`
  ${formIconStyles}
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
  margin-top: -3rem;
  margin-bottom: 1rem;
  padding: 0 2rem;
  min-height: 2rem;
`;

export const PWDRequisiteDiv = styled.div`
  ${({ theme }) => css`
    color: ${theme.colors.black}
  `}
`;
