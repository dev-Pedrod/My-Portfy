import styled, { css } from "styled-components";

// components
import { Container as Text } from "../../TextComponent/styles";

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
    background-color: ${theme.colors.white};
    border-radius: 1.5rem;
    width: 55rem;
    top: 5.5rem;
    z-index: 99;

    @media ${theme.media.lteMedium} {
        width: 95%;
    }
  `}
`;

export const Header = styled.header`
  ${({ theme }) => css`
    align-items: center;
    border-bottom: .1rem solid ${theme.colors.Gray};
    display: flex;
    height: 5rem;
    justify-content: space-between;
    padding: 0 1rem;
  `}
`;

export const HeaderBtn = styled.button`
  ${({ theme }) => css`
    align-items: center;
    background: 0;
    border: 0;
    border-radius: 100%;
    display: flex;
    height: 100%;
    justify-content: center;
    outline: 0;
    transition: .2s;
    width: 2.5rem;
    cursor: pointer;
  `}
`;

export const CloseIcon = styled(IoCloseCircle)`
  ${({ theme }) => css`
    height: 100%;
    width: 100%;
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
    height: 8rem;
    width: 8rem;
    margin-top: 1.5rem;
    border-radius: 5rem;
  `}
`;

export const TopDiv = styled.div`
  ${({ theme }) => css`
    align-items: center;
    display: flex;
    padding: 0rem 2rem;
  `}
`;

export const PostTopDiv = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    width: 100%;
    text-align: start;
    padding-left: 3rem;
  `}
`;

export const PostForm = styled.form`
  ${({ theme }) => css`
    background: ${theme.colors.white};
    padding: 1rem 2rem 2rem 2rem;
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
    border-radius: .5rem;
    color: ${theme.colors.black};
    font-size: ${theme.font.sizes.xsmall};
    height: 3.5rem;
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
    height: 23rem;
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
  ${({ theme }) => css`
    padding: 0.9rem 1.8rem;
    border: 0.2rem solid ${theme.colors.mintStrong};
    border-radius: 5rem;
    background: ${theme.colors.mint};
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.heading};
    font-size: ${theme.font.sizes.xxsmall};
    font-weight: ${theme.font.weight.bold};
    cursor: pointer;
    transition: ${theme.transitions.fast};

    &:hover:not(:disabled) {
      background: ${theme.colors.mintStrong};
    }

    &:disabled {
      cursor: default;
      opacity: 0.65;
    }

    &:focus-visible {
      outline: 0.2rem solid ${theme.colors.mintDark};
      outline-offset: 0.2rem;
    }
  `}
`;

export const Footer = styled.div`
  ${({ theme }) => css`
    align-items: center;
    display: flex;
    justify-content: space-between;
  `}
`;

export const AddImageBtn = styled.button`
  ${({ theme }) => css`
    display: flex;
    border: none;
    border-radius: 5rem;
    outline: none;
    cursor: pointer;
    background: ${theme.colors.white};
    height: 100%;
    padding: 1rem 1rem;
    transition: all .5s;
    width: auto;
    color: ${theme.colors.darkGray};
    font-size: ${theme.font.sizes.xxsmall};
    justify-content: center;
    align-items: center;
    gap: .5rem;
    text-decoration: underline ;
  `}
`;

export const AddImageInput = styled.input`
  ${({ theme }) => css`
    cursor: pointer;
    height: 6rem;
    opacity: 0;
    position: absolute;
    width: 16rem;
  `}
`;

export const AddImage = styled(BsCardImage)`
  ${({ theme }) => css`
    height: 2rem;
    width: 2rem;
  `}
`;

export const InputButton = styled.button`
  ${({ theme }) => css`
    border: none;
    border-radius: 5rem;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    background: ${theme.colors.mediumGray};
    font-size: ${theme.font.sizes.xsmall};
    height: 100%;
    padding: .8rem 1rem;
    transition: all .5s;
    width: auto;

    &:hover {
      background: ${theme.colors.Gray};
    }
  `}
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
    height: 100%;
    padding: .8rem .8rem;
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
  padding: 0 1rem;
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
  ${({ theme, $selected }) => css`
    background: ${$selected ? theme.colors.mint : theme.colors.white};
    border: .1rem solid ${$selected ? theme.colors.mintDark : theme.colors.Gray};
    border-radius: 5rem;
    color: ${theme.colors.darkBlue};
    cursor: pointer;
    font-size: ${theme.font.sizes.small};
    font-weight: ${$selected ? 700 : 400};
    padding: .4rem 1rem;
    transition: .2s;

    &:hover {
      border-color: ${theme.colors.mintDark};
    }

    &:focus-visible {
      outline: .2rem solid ${theme.colors.mintDark};
      outline-offset: .2rem;
    }
  `}
`;
