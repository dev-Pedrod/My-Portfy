import { FiCrop } from 'react-icons/fi';

import { RemoveAttachmentButton } from '../../../../shared/ui/RemoveAttachmentButton';
import * as Styled from './styles';

type ImagePreviewProps = {
  imagePreview: string | null;
  onRemove: () => void;
  /**
   * Abre o editor de ajuste da foto (#1014). Sem a prop (capa
   * legada, que não tem linha na galeria para endereçar), o botão
   * não aparece.
   */
  onAdjust?: () => void;
};

/**
 * Prévia da imagem anexada na galeria do composer, abaixo do
 * texto (#851): a foto aparece como ela é, na proporção natural.
 * A remoção fica no botão padrão sobre a imagem; o ajuste de
 * exibição (#1014) abre pelo botão "Ajustar".
 */
export const ImagePreview = ({
  imagePreview,
  onRemove,
  onAdjust,
}: ImagePreviewProps) => {
  if (!imagePreview) return null;
  return (
    <Styled.ImagePreviewFrame>
      <Styled.ImagePreviewImg src={imagePreview} alt="" draggable={false} />
      <RemoveAttachmentButton onClick={onRemove} />
      {onAdjust && (
        <Styled.AdjustImageButton type="button" onClick={onAdjust}>
          <FiCrop aria-hidden="true" size={15} />
          Ajustar
        </Styled.AdjustImageButton>
      )}
    </Styled.ImagePreviewFrame>
  );
};
