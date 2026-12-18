import styled, { css } from "styled-components";

//assets
import { IoMdKey } from "react-icons/io";
import {
  divInputStyles,
  errorMessageStyles,
  formButtonStyles,
  formIconStyles,
  formInputStyles,
  formLabelStyles,
} from "../../assets/styles/form-styles";


export const ResetContainer = styled.div`
  ${({ theme }) => css`
    background: ${theme.colors.white};
    color: ${theme.colors.black};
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
`;

export const Form = styled.form`
    align-items: center;
    justify-content: center;
    max-width: 35.5rem;
    height: auto;
    width: 100%;
    z-index: 1;
    display: grid;
    margin: 0 auto;
    padding: 0 3.2rem 3rem;

    @media screen and (max-width: 480px) {
        padding: 3.2rem 2rem;
  }
`;

export const FormH1 = styled.h1`
${({ theme }) => css`
    font-weight: bold;
    margin-top: 20%;
    margin-bottom: 10%;
    color: ${theme.colors.black};
    font-size: ${theme.font.sizes.medium};
    text-align: center;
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

export const PasswordIcon = styled(IoMdKey)`
  ${formIconStyles}
`;

export const FormInput = styled.input`
  ${formInputStyles}
`;

export const FormButton = styled.button`
  ${formButtonStyles}
`;
