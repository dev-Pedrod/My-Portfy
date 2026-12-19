import styled, { css } from "styled-components";

// components
import { Container as Text } from "../../../../shared/ui/TextComponent/styles";
import {
  chipButtonStyles,
  iconButtonStyles,
  primaryButtonStyles,
  secondaryButtonStyles,
} from "../../../../shared/ui/styles/button-styles";

// icons
import { IoCloseCircle } from "react-icons/io5";
import { BsCardImage } from "react-icons/bs";
import { FaTrash } from "react-icons/fa";
import { AiOutlineLoading3Quarters } from "react-icons/ai"

export const Overlay = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 1.6rem;
    overflow-y: auto;
    background: rgba(0,0,0,.6);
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
    border-bottom: .1rem solid ${theme.colors.Gray};
    display: flex;
    min-height: 5.6rem;
    justify-content: space-between;
    gap: 1.6rem;
    padding: 0.6rem 1.2rem 0.6rem 2rem;
  `}
`;

export const HeaderBtn = styled.button`
  ${iconButtonStyles("medium")}
`;

export const CloseIcon = styled(IoCloseCircle)`
  ${({ theme }) => css`
    height: 2.6rem;
    width: 2.6rem;
  `}
`;

export const UserDiv = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 100%;
    width: auto;

    ${Text} {
      margin-top: .2rem;
      color: ${theme.colors.black};
      font-size: ${theme.font.sizes.small};
    }
  `}
`;

export const AuthorImage = styled.img`
  ${({ theme }) => css`
    height: 5.6rem;
    width: 5.6rem;
    flex-shrink: 0;
    object-fit: cover;
    border-radius: 5rem;
  `}
`;

export const TopDiv = styled.div`
  ${({ theme }) => css`
    align-items: flex-start;
    display: flex;
    gap: 1.6rem;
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
    margin-bottom: .1rem;
    margin-top: .8rem;
    font-size: ${theme.font.sizes.xsmall};
    color: ${theme.colors.darkGray};
  `}
`;

export const Inputs = styled.input`
  ${({ theme }) => css`
    border: .1rem solid ${theme.colors.Gray};
    border-radius: 1rem;
    color: ${theme.colors.black};
    font-size: ${theme.font.sizes.xsmall};
    height: 4.4rem;
    width: 100%;
    outline: none;
    padding-left: .7rem;
    transition: .2s;

    &:focus,
    &:focus-visible {
      outline: none;
      border-color: ${theme.colors.mintDark};
      box-shadow: ${theme.shadows.focus};
    }
  `}
`;

export const TextArea = styled.textarea`
  ${({ theme }) => css`
    padding: 1rem;
    border: .1rem solid ${theme.colors.Gray};
    border-radius: .5rem;
    color: ${theme.colors.black};
    font-size: ${theme.font.sizes.xsmall};
    height: 18rem;
    outline: 0;
    resize: none;
    width: 100%;
    transition: .2s;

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
  ${secondaryButtonStyles("medium")}
`;

export const Footer = styled.div`
  ${({ theme }) => css`
    align-items: center;
    display: flex;
    flex-wrap: wrap;
    gap: 1.2rem;
    justify-content: space-between;
    margin-top: 1.6rem;
  `}
`;

export const AddImageBtn = styled.button`
  ${secondaryButtonStyles("medium")}
  position: relative;
  overflow: hidden;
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
  ${primaryButtonStyles("medium")}
  margin-left: auto;
`;

export const ImagePreviewDiv = styled.div`
  ${({ theme }) => css`
    display: flex;
    cursor: default;
    height: 5rem;
    padding: .5rem;
    gap: 1rem;
    align-items: center;
    justify-content: flex-start;
    width: 100%;
    border: 1px dashed gray;
    margin-bottom: .5rem;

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
    transition: all .5s;
    cursor: pointer;
    opacity: .5;

    &:hover {
      opacity: 1;
    }
  `}
`;

export const LoadingDiv = styled.div`
  ${({ theme }) => css`
    display: flex;
    gap: 1rem;
    border: none;
    border-radius: 5rem;
    align-items: center;
    justify-content: center;
    background: ${theme.colors.mediumGray};
    min-height: 4.4rem;
    margin-left: auto;
    padding: 0 1.6rem;
    width: auto;

    @media ${theme.media.lteMedium} {
      max-width: 13rem;
    }
  `}
`;

export const LoadingText = styled.p`
  ${({ theme }) => css`
    font-size: ${theme.font.sizes.xsmall};
    color: ${theme.colors.darkGray};
    word-wrap: break-word;
    width: auto;

    @media ${theme.media.lteMedium} {
      font-size: ${theme.font.sizes.xxsmall};
    }
  `}
`;

export const Loading = styled(AiOutlineLoading3Quarters)`
  ${({ theme }) => css`
    color: ${theme.colors.darkGray};
    animation: loop 1s infinite linear;
    margin-top: .2rem;
    width: 2rem;
    height: 2rem;
    justify-content: center;
    align-items: center;

    @keyframes loop {
      from {
        transform: rotate(0deg);
      }
      to {
        transform: rotate(360deg);
      }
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
    margin-bottom: .5rem;
    padding: 0;
  `}
`;

export const CategoryChips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: .5rem;
`;

export const CategoryChip = styled.button<{ $selected: boolean }>`
  ${({ $selected }) => chipButtonStyles($selected)}
`;
