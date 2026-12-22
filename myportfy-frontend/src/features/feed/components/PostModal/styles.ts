import styled, { css } from 'styled-components';

// components
import { Container as Text } from '../../../../shared/ui/TextComponent/styles';
import {
  chipButtonStyles,
  iconButtonStyles,
  primaryButtonStyles,
  secondaryButtonStyles,
} from '../../../../shared/ui/styles/button-styles';

// icons
import { BsCardImage } from 'react-icons/bs';
import { FaTrash } from 'react-icons/fa';

export const Overlay = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 1.6rem;
    overflow-y: auto;
    background: rgba(0, 0, 0, 0.6);
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    top: 0;
    z-index: 98;
    cursor: default;
  `}
`;

export const ContainerModal = styled.div`
  ${({ theme }) => css`
    position: fixed;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    background-color: ${theme.colors.white};
    border-radius: 1.6rem;
    width: min(55rem, calc(100vw - 3.2rem));
    max-height: calc(100dvh - 3.2rem);
    overflow-y: auto;
    z-index: 99;
    box-shadow: ${theme.shadows.cardHover};
  `}
`;

export const Header = styled.header`
  ${({ theme }) => css`
    align-items: center;
    border-bottom: 0.1rem solid ${theme.colors.Gray};
    display: flex;
    min-height: 5.6rem;
    justify-content: space-between;
    gap: 1.6rem;
    padding: 0.6rem 1.2rem 0.6rem 2rem;
  `}
`;

export const UserDiv = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: 1.2rem;
    width: auto;

    strong {
      display: block;
      font-size: 1.55rem;
      color: ${theme.colors.navy};
    }
    small {
      display: block;
      font-size: 1.35rem;
      color: ${theme.colors.textMuted};
    }

    ${Text} {
      margin-top: 0.2rem;
      color: ${theme.colors.black};
      font-size: ${theme.font.sizes.small};
    }
  `}
`;

export const AuthorImage = styled.img`
  ${({ theme }) => css`
    height: 4.8rem;
    width: 4.8rem;
    flex-shrink: 0;
    object-fit: cover;
    border-radius: 5rem;
  `}
`;

export const TopDiv = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    gap: 1.2rem;
    padding: 1.6rem 2rem 0;

    @media ${theme.media.lteMedium} {
      padding: 1.6rem 1.6rem 0;
    }
  `}
`;

export const PostTopDiv = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
    text-align: start;
  `}
`;

export const PostForm = styled.form`
  ${({ theme }) => css`
    background: ${theme.colors.white};
    padding: 1.2rem 2rem 2rem;

    @media ${theme.media.lteMedium} {
      padding: 1.2rem 1.6rem 1.6rem;
    }
    cursor: default;
    border-radius: 0 0 1.5rem 1.5rem;
  `}
`;

export const FormLabel = styled.label`
  ${({ theme }) => css`
    margin-bottom: 0.1rem;
    margin-top: 0.8rem;
    font-size: ${theme.font.sizes.xsmall};
    color: ${theme.colors.darkGray};
  `}
`;

export const Inputs = styled.input`
  ${({ theme }) => css`
    /* Título discreto: só a linhazinha, sem caixa nem borda verde. */
    border: none;
    border-bottom: 0.1rem solid ${theme.colors.border};
    border-radius: 0;
    background: transparent;
    color: ${theme.colors.navy};
    font-size: 1.6rem;
    font-weight: 600;
    height: 4.4rem;
    width: 100%;
    outline: none;
    padding: 0;
    transition: 0.2s;

    &:focus,
    &:focus-visible {
      outline: none;
      border-bottom-color: ${theme.colors.navy};
      box-shadow: none;
    }
  `}
`;

export const TextArea = styled.textarea`
  ${({ theme }) => css`
    padding: 1rem;
    border: 0.1rem solid ${theme.colors.Gray};
    border-radius: 0.5rem;
    color: ${theme.colors.black};
    font-size: ${theme.font.sizes.xsmall};
    height: 18rem;
    outline: 0;
    resize: none;
    width: 100%;
    transition: 0.2s;

    &:focus,
    &:focus-visible {
      outline: none;
      border-color: ${theme.colors.mintDark};
      box-shadow: ${theme.shadows.focus};
    }

    @media ${theme.media.lteMedium} {
      max-height: 25rem;
    }
  `}
`;

export const ErrorMessage = styled.p`
  ${({ theme }) => css`
    font-size: ${theme.font.sizes.xxsmall};
    color: ${theme.colors.secondaryColor};
    text-align: center;
    margin-bottom: 1rem;
  `}
`;

export const ErrorBox = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
  margin-bottom: 1rem;

  ${ErrorMessage} {
    margin-bottom: 0;
  }
`;

export const ResendButton = styled.button`
  ${secondaryButtonStyles('medium')}
`;

export const Footer = styled.div`
  ${({ theme }) => css`
    align-items: center;
    display: flex;
    flex-wrap: wrap;
    gap: 1.2rem;
    justify-content: space-between;
    margin-top: 1.2rem;
    padding-top: 1.2rem;
    border-top: 0.1rem solid ${theme.colors.border};
  `}
`;

export const AddImageBtn = styled.button`
  ${({ theme }) => css`
    position: relative;
    overflow: hidden;
    display: inline-flex;
    align-items: center;
    gap: 0.8rem;
    min-height: 4.4rem;
    padding: 0 0.8rem;
    border: none;
    background: none;
    font: inherit;
    font-size: 1.45rem;
    font-weight: 600;
    color: ${theme.colors.textMuted};
    cursor: pointer;
    &:hover {
      color: ${theme.colors.mintDark};
    }
  `}
`;

export const AddImageInput = styled.input`
  ${({ theme }) => css`
    cursor: pointer;
    inset: 0;
    height: 100%;
    opacity: 0;
    position: absolute;
    width: 100%;
  `}
`;

export const AddImage = styled(BsCardImage)`
  ${({ theme }) => css`
    height: 2rem;
    width: 2rem;
  `}
`;

export const InputButton = styled.button`
  ${primaryButtonStyles('medium')}
  margin-left: auto;
`;

export const ImagePreviewDiv = styled.div`
  ${({ theme }) => css`
    display: flex;
    cursor: default;
    height: 5rem;
    padding: 0.5rem;
    gap: 1rem;
    align-items: center;
    justify-content: flex-start;
    width: 100%;
    border: 1px dashed gray;
    margin-bottom: 0.5rem;

    ${Text} {
      @media ${theme.media.lteMedium} {
        font-size: ${theme.font.sizes.xsmall};
      }
    }
  `}
`;

export const ImagePreview = styled.img`
  ${({ theme }) => css`
    height: 100%;
    width: auto;
  `}
`;

export const RemoveImageButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.6rem;
  border: none;
  border-radius: 50%;
  background: transparent;
  cursor: pointer;
  flex: none;
`;

export const ImageTrash = styled(FaTrash)`
  ${({ theme }) => css`
    height: 2rem;
    width: 2rem;
    transition: all 0.5s;
    cursor: pointer;
    opacity: 0.5;

    &:hover {
      opacity: 1;
    }
  `}
`;

export const CategoryFieldset = styled.fieldset`
  border: 0;
  margin: 0;
  padding: 0;
  margin-top: 1.2rem;
`;

export const CategoryLegend = styled.legend`
  ${({ theme }) => css`
    color: ${theme.colors.textMuted};
    font-size: ${theme.font.sizes.small};
    margin-bottom: 0.5rem;
    padding: 0;
  `}
`;

export const CategoryChips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
`;

export const CategoryChip = styled.button<{ $selected: boolean }>`
  ${({ $selected }) => chipButtonStyles($selected)}
`;

export {
  CloseIcon,
  HeaderBtn,
  Loading,
  LoadingDiv,
  LoadingText,
} from '../../../../shared/ui/styles/modal-styles';
