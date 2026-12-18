import styled, { css } from "styled-components";

// icons
import { IoMailOutline } from "react-icons/io5";

// components
import { Container as Text } from "../TextComponent/styles";
import {
  divInputStyles,
  errorMessageStyles,
  formButtonStyles,
  formIconStyles,
  formInputStyles,
  formLabelStyles,
} from "../../assets/styles/form-styles";



export const ForgotContainer = styled.div`
${({ theme }) => css`
    background: ${theme.colors.white};
    cursor: default;

    ${Text} {
      margin-top: .3rem;
      text-align: center;
    }
  `}
`;

export const FormWrap = styled.div`
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: center;

    @media screen and (max-width: 40rem) {
        height: 80%;
    }
`;

export const FormContent = styled.div`
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: center;

    @media screen and (max-width: 48rem) {
        padding: 1rem;
    }
`;

export const Form = styled.form`
    align-items: center;
    justify-content: center;
    max-width: 35.4rem;
    height: auto;
    width: 100%;
    z-index: 1;
    display: grid;
    margin: 0 auto;
    padding: 0 3.2rem 3rem;

    @media screen and (max-width: 480px) {
        padding: 3.2rem 1.5rem;
  }
`;

export const FormH1 = styled.h1`
${({ theme }) => css`
    margin-bottom: 10%;
    color: ${theme.colors.black};
    font-size: ${theme.font.sizes.medium};
    text-align: center;

    @media ${theme.media.lteMedium} {
      margin-top: 10%;
    }
  `}
`;

export const DivInput = styled.div<{ $hasError?: boolean }>`
  ${divInputStyles}
`;

export const ErrorMessage = styled.p`
  ${errorMessageStyles}
  margin-top: -3rem;
  padding: 0 2rem;
  margin-bottom: 0.5rem;
  min-height: 2rem;
`;

export const EmailIcon = styled(IoMailOutline)`
  ${formIconStyles}
`;

export const FormInput = styled.input`
  ${formInputStyles}
`;

export const FormButton = styled.button`
  ${formButtonStyles}
`;

export const TextTimer = styled.span`
  ${({ theme }) => css`
    font-size: ${theme.font.sizes.xxsmall};
    width: auto;
    height: auto;
    text-align: center;
    margin: .3rem;
    color: ${theme.colors.darkGray};
  `}
`;
