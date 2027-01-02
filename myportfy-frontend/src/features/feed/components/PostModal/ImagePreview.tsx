import { FiCrop, FiEdit2 } from 'react-icons/fi';

import { RemoveAttachmentButton } from '../../../../shared/ui/RemoveAttachmentButton';
import {
  feedFrameStyle,
  hasFeedFrame,
  resolveFeedFrame,
  type ImageFrame,
} from '../PostComponent/feed-image-frame';
import * as Styled from './styles';

type ImagePreviewProps = {
  imagePreview: string | null;
  /** Sem a prop, o botão de remover não aparece (edição de post, #1020). */
  onRemove?: () => void;
  /**
   * Abre o editor de ajuste da foto (#1014). Sem a prop (capa
   * legada, que não tem linha na galeria para endereçar), o botão
   * não aparece.
   */
  onAdjust?: () => void;
  /**
   * Reabre o editor de anexar nesta foto (fluxo do LinkedIn,
   * proposta de 2026-12-28): o botão "Editar" mora ao lado do
   * "Ajustar". Sem a prop (capa legada), o botão não aparece.
   */
  onEdit?: () => void;
  /**
   * Ajuste atual da foto no composer (#1014). Com enquadramento
   * de feed, a prévia aplica o MESMO estilo da exibição — ela é a
   * foto do feed no composer (#1020).
   */
  frame?: ImageFrame;
};

/**
 * Prévia da imagem anexada na galeria do composer, abaixo do
 * texto (#851). Sem ajuste, a foto aparece como ela é, na
 * proporção natural. Com enquadramento de feed, a prévia vira a
 * moldura do feed (quadrado, cover, foco e zoom do ajuste): o
 * autor volta do editor e VÊ o ajuste aplicado — sem isso, não
 * havia confirmação nenhuma de que o ajuste tinha pego (#1020).
 * O corte do post aberto não entra aqui: ele é da outra exibição.
 * A remoção fica no botão padrão sobre a imagem; o ajuste de
 * exibição (#1014) abre pelo botão "Ajustar".
 */
export const ImagePreview = ({
  imagePreview,
  onRemove,
  onAdjust,
  onEdit,
  frame,
}: ImagePreviewProps) => {
  if (!imagePreview) return null;
  const feedFrame = resolveFeedFrame(frame);
  const framed = hasFeedFrame(feedFrame);
  return (
    <Styled.ImagePreviewFrame $framed={framed}>
      <Styled.ImagePreviewImg
        src={imagePreview}
        alt=""
        draggable={false}
        $framed={framed}
        style={
          framed
            ? { objectFit: 'cover', ...feedFrameStyle(feedFrame) }
            : undefined
        }
      />
      {onRemove && <RemoveAttachmentButton onClick={onRemove} />}
      {(onAdjust || onEdit) && (
        <Styled.PreviewActions>
          {onAdjust && (
            <Styled.AdjustImageButton type="button" onClick={onAdjust}>
              <FiCrop aria-hidden="true" size={15} />
              Ajustar
            </Styled.AdjustImageButton>
          )}
          {onEdit && (
            <Styled.EditImageButton type="button" onClick={onEdit}>
              <FiEdit2 aria-hidden="true" size={15} />
              Editar
            </Styled.EditImageButton>
          )}
        </Styled.PreviewActions>
      )}
    </Styled.ImagePreviewFrame>
  );
};
