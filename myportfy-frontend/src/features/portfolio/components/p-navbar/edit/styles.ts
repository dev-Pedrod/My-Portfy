import styled, { css } from 'styled-components';

// icons
import { FaTrash } from 'react-icons/fa';

export const Overlay = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    align-items: center;
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    top: 0;
    z-index: 99;
    cursor: default;
  `}
`;

export const OptionsDiv = styled.div`
  ${({ theme }) => css`
    position: fixed;
    max-height: 44rem;
    overflow: hidden;
    background-color: ${theme.colors.white};
    border-radius: 1.5rem;
    width: auto;
    top: 7rem;
    left: 33%;
    z-index: 100;
    box-shadow: 0 0 1em rgba(0, 0, 0, 0.3);

    @media screen and (max-width: 968px) {
      width: 100%;
      left: 0;
    }
  `}
`;

export const Options = styled.div`
  ${({ theme }) => css`
    background: ${theme.colors.white};
    padding: 0.5rem 1rem;
    height: auto;
    max-height: 40rem;
    width: auto;
    gap: 1.5rem;
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
    align-items: flex-start;
    font-size: 1rem;

    @media ${theme.media.lteMedium} {
      gap: 0.5rem;
    }
  `}
`;

export const PropsContainer = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    width: auto;
    gap: 1rem;
    max-height: 34rem;
    overflow-y: scroll;

    @media screen and (max-width: 968px) {
      width: 100%;
      left: 0;
    }
  `}
`;

export const PropsWrap = styled.div`
  ${({ theme }) => css`
    display: flex;
    height: auto;
    flex-direction: row;
    width: auto;
  `}
`;

export const DivProps = styled.div`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    width: 20rem;
    gap: 0.5rem;
    justify-content: space-between;

    @media ${theme.media.lteMedium} {
      padding-top: 1rem;
      width: 18rem;
    }
  `}
`;

export const Footer = styled.div`
  ${({ theme }) => css`
    z-index: 10;
    align-items: center;
    padding: 0.5rem 1rem;
    border-top: 1px solid ${theme.colors.Gray};
    display: flex;
    justify-content: flex-end;
  `}
`;

export const Header = styled.header<{
  $borderTop?: boolean;
  $secondHeader?: boolean;
}>`
  ${({ theme, $borderTop, $secondHeader }) => css`
    align-items: center;
    border-top: ${$borderTop ? `.1rem solid ${theme.colors.Gray}` : 'none'};
    border-bottom: 0.1rem solid ${theme.colors.Gray};
    display: flex;
    height: ${$secondHeader ? '3rem' : '5rem'};
    justify-content: ${$secondHeader ? 'center' : 'space-between'};
    padding: 1rem;
  `}
`;

export {
  AddImageInput,
  CheckboxDiv,
  Color,
  ColorDiv,
  ColorPicker,
  DivIcon,
  ImageTrash,
  InputButton,
  Inputs,
  Labels,
  Select,
  SelectOptions,
} from './field-styles';
