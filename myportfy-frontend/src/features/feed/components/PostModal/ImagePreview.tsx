import { RemoveAttachmentButton } from '../../../../shared/ui/RemoveAttachmentButton';
import * as Styled from './styles';

type ImagePreviewProps = {
  imagePreview: string | null;
  onRemove: () => void;
};

/**
 * Prévia da imagem anexada na galeria do composer, abaixo do
 * texto (#851): desde a #709 a foto aparece **como ela é** —
 * inteira, no formato natural, do jeito que sai no feed (a etapa
 * de recorte foco/escala saiu do fluxo de post). A remoção fica
 * no botão padrão sobre a imagem.
 */
export const ImagePreview = ({ imagePreview, onRemove }: ImagePreviewProps) => {
  if (!imagePreview) return null;
  return (
    <Styled.ImagePreviewFrame>
      <Styled.ImagePreviewImg src={imagePreview} alt="" draggable={false} />
      <RemoveAttachmentButton onClick={onRemove} />
    </Styled.ImagePreviewFrame>
  );
};
