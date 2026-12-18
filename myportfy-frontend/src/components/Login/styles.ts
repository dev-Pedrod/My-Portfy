import styled, { css } from "styled-components";
import { Link as LinkR } from "react-router-dom";

// icons
import { IoPersonCircle } from "react-icons/io5";
import { IoMdKey } from "react-icons/io";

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

export const LoginContainer = styled.div`
  ${({ theme }) => css`
    background: ${theme.colors.white};
    color: ${theme.colors.black};

    ${Title} {
      margin-bottom: 10%;
      text-align: center;
    }

    ${Text} {
      color: ${theme.colors.mintDark};
      text-decoration: underline ${theme.colors.mintDark};
      font-size: ${theme.font.sizes.xxsmall};
      font-weight: ${theme.font.weight.bold};;
    }
  `}
`;

export const FormWrap = styled.div`
  ${({ theme }) => css`
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: center;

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
      padding: 2rem 2rem;
    }
  `}
`;

export const FormLabel = styled.label`
  ${formLabelStyles}
`;

export const DivInput = styled.div<{ $hasError?: boolean }>`
  ${divInputStyles}
`;

export const FormInput = styled.input`
  ${formInputStyles}
`;

export const ErrorMessage = styled.p`
  ${errorMessageStyles}
  margin-top: -2.5rem;
  margin-bottom: 1rem;
  min-height: 2rem;
`;

export const FormButton = styled.button`
  ${formButtonStyles}
`;

export const DivLinks = styled.div`
  ${({ theme }) => css`
    display: flex;
    margin-top: 0.5rem;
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
