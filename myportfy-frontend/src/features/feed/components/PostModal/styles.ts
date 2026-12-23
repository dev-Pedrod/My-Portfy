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

export {
  Footer,
  AddImageBtn,
  AddImageInput,
  AddImage,
  InputButton,
  ImagePreviewDiv,
  ImagePreview,
  RemoveImageButton,
  ImageTrash,
} from './footer-image-styles';

export {
  CloseIcon,
  HeaderBtn,
  Loading,
  LoadingDiv,
  LoadingText,
} from '../../../../shared/ui/styles/modal-styles';

export {
  CategoryChip,
  CategoryChips,
  CategoryFieldset,
  CategoryLegend,
  ErrorBox,
  ErrorMessage,
  FormLabel,
  Inputs,
  PostForm,
  ResendButton,
  TextArea,
} from './form-styles';
