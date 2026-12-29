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
    /* Sem o traço de divisão sobre Foto/Publicar (#1042). */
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

/**
 * Faixa da galeria no formulário do composer: prévia e miniaturas
 * abaixo do campo de texto, na ordem de leitura do post publicado
 * (texto → fotos → rodapé) desde a #851. O respiro horizontal é o
 * do próprio formulário; aqui fica só o afastamento do texto.
 */
export const ImagePreviewSlot = styled.div`
  margin-top: 1.2rem;
`;

/**
 * Moldura da prévia da galeria do composer (#522): mesma
 * apresentação da capa do feed (formato natural da foto desde a
 * #709, cantos arredondados). Com enquadramento de feed aplicado
 * ($framed, #1020), a moldura assume o quadrado 1:1 do feed — é
 * dentro dela que o foco e o zoom do ajuste se aplicam, como no
 * card publicado.
 */
export const ImagePreviewFrame = styled.div<{ $framed?: boolean }>`
  ${({ theme, $framed }) => css`
    position: relative;
    overflow: hidden;
    width: 100%;
    border-radius: 1.2rem;
    background: ${theme.colors.mintSoft};
    ${
      $framed &&
      css`
        aspect-ratio: 1 / 1;
      `
    }
  `}
`;

export const ImagePreviewImg = styled.img<{ $framed?: boolean }>`
  display: block;
  width: 100%;
  user-select: none;
  -webkit-user-drag: none;
  ${({ $framed }) =>
    $framed
      ? css`
          height: 100%;
          object-fit: cover;
        `
      : css`
          height: auto;
          max-height: 42rem;
          object-fit: contain;
        `}
`;

/**
 * Botão "Ajustar" da prévia (#1014): canto inferior esquerdo da
 * foto selecionada, sobre a imagem. Controle SOBRE foto usa os
 * tokens de mídia da casa (fundo navy translúcido, texto branco,
 * iguais nos dois temas), como o botão de remover anexo e os
 * selos sobre foto: contraste garantido sobre qualquer imagem.
 * O fundo era `navy` — que no tema escuro é a tinta clara dos
 * títulos — e o botão virava uma pílula branca de texto branco,
 * ilegível justamente no escuro (#1020).
 */
export const AdjustImageButton = styled.button`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.7rem 1.2rem;
    border: none;
    border-radius: 999px;
    background: ${theme.colors.onMediaBadge};
    color: ${theme.colors.onMedia};
    font: inherit;
    font-size: 1.3rem;
    font-weight: 600;
    cursor: pointer;

    &:hover {
      background: ${theme.colors.onMediaBadgeStrong};
    }
  `}
`;

/**
 * Linha de ações sobre a prévia, no canto inferior esquerdo:
 * "Ajustar" (enquadramento do feed, #1014) e "Editar" (reabre
 * o editor de anexar na foto, fluxo do LinkedIn — proposta de
 * 2026-12-28). Os botões moram aqui dentro; quem posiciona
 * sobre a foto é este contêiner.
 */
export const PreviewActions = styled.div`
  position: absolute;
  left: 1.2rem;
  bottom: 1.2rem;
  display: flex;
  gap: 0.8rem;
`;

/** Botão "Editar" da prévia: mesma pílula sobre foto do Ajustar. */
export const EditImageButton = styled(AdjustImageButton)``;

export {
  PostForm,
  Inputs,
  ErrorMessage,
  ErrorBox,
  ResendButton,
} from './form-styles';
