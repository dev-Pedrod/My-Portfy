import styled, { css } from 'styled-components';

// components
import {
  chipButtonStyles,
  iconButtonStyles,
  primaryButtonStyles,
  secondaryButtonStyles,
} from '../../../../shared/ui/styles/button-styles';

// icons
import { BsCardImage } from 'react-icons/bs';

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

/** Faixa do topo do modal onde a prévia entra, acima dos textos (#522). */
export const ImagePreviewSlot = styled.div`
  ${({ theme }) => css`
    padding: 1.6rem 2rem 0;

    @media ${theme.media.lteMedium} {
      padding: 1.6rem 1.6rem 0;
    }
  `}
`;

/**
 * Moldura da prévia no topo do composer (#522): mesma apresentação
 * da capa do feed (16/9, cantos arredondados, imagem absoluta fora
 * do fluxo para o espaço já nascer reservado).
 */
export const ImagePreviewFrame = styled.div`
  ${({ theme }) => css`
    position: relative;
    overflow: hidden;
    width: 100%;
    aspect-ratio: 16 / 9;
    max-height: 42rem;
    border-radius: 1.2rem;
    background: linear-gradient(
      135deg,
      ${theme.colors.mintSoft},
      ${theme.colors.mint}
    );
    cursor: grab;

    &:active {
      cursor: grabbing;
    }
  `}
`;

export const ImagePreviewImg = styled.img`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
  display: block;
  user-select: none;
  -webkit-user-drag: none;
`;

export {
  PostForm,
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
