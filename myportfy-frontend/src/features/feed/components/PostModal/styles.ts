import styled, { css } from 'styled-components';

// components
import { Container as Text } from '../../../../shared/ui/TextComponent/styles';

/**
 * O composer também abre de dentro do modal de detalhe do post
 * (overlay em z-index 100): precisa nascer acima dele — abaixo,
 * fica escondido e inalcançável sob o overlay do detalhe. Segue
 * abaixo da faixa 200/201 dos diálogos que abrem de dentro dele
 * (FrameEditor, visibilidade do contador, confirmações).
 */
export const Overlay = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 1.6rem;
    overflow-y: auto;
    background: ${theme.colors.overlayBlack};
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    top: 0;
    z-index: 110;
    cursor: default;
  `}
`;

export const ContainerModal = styled.div`
  ${({ theme }) => css`
    position: fixed;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    background-color: ${theme.colors.surface};
    border-radius: 1.6rem;
    width: min(55rem, calc(100vw - 3.2rem));
    max-height: calc(100dvh - 3.2rem);
    overflow-y: auto;
    z-index: 111;
    box-shadow: ${theme.shadows.cardHover};
  `}
`;

/**
 * Fechar do composer no padrão do X da visualização do post (#560):
 * só o ×, sem círculo, cinza com hover navy.
 */
export const CloseButton = styled.button`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 4.4rem;
    height: 4.4rem;
    padding: 0;
    border: none;
    background: transparent;
    color: ${theme.colors.textSecondary};
    cursor: pointer;
    transition: ${theme.transitions.fast};

    svg {
      width: 2rem;
      height: 2rem;
    }

    &:hover {
      color: ${theme.colors.navy};
    }

    &:focus-visible {
      outline: 0.3rem solid ${theme.colors.focusRing};
      outline-offset: 0.2rem;
    }
  `}
`;

export const Header = styled.header`
  ${({ theme }) => css`
    align-items: center;
    border-bottom: 0.1rem solid ${theme.colors.neutral};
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
      color: ${theme.colors.textStrong};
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
  ImagePreviewSlot,
  ImagePreviewFrame,
  ImagePreviewImg,
  AdjustImageButton,
  PreviewActions,
  EditImageButton,
} from './footer-image-styles';

export {
  Loading,
  LoadingDiv,
  LoadingText,
} from '../../../../shared/ui/styles/modal-styles';

export {
  ErrorBox,
  ErrorMessage,
  Inputs,
  PostForm,
  ResendButton,
  ViewVisibilityRow,
} from './form-styles';
