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

export {
  PostForm,
  FormLabel,
  Inputs,
  TextArea,
  ErrorMessage,
  ErrorBox,
  ResendButton,
  CategoryFieldset,
  CategoryLegend,
  CategoryChips,
  CategoryChip,
} from './form-styles';
