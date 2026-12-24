import { cardCropStyle, type CardCrop } from '../../../portfolio/card-crop';
import { useCardCropGestures } from '../../../portfolio/templates/generic/useCardCropGestures';
import { RemoveAttachmentButton } from '../../../../shared/ui/RemoveAttachmentButton';
import * as Styled from './styles';

type ImagePreviewProps = {
  imagePreview: string | null;
  crop: CardCrop;
  onCrop: (crop: CardCrop) => void;
  onRemove: () => void;
};

/**
 * Prévia da imagem anexada no topo do composer (#522): preenche a
 * área do jeito que a capa sai no feed e aceita o mesmo ajuste por
 * gestos dos cards do portfólio (arrastar move o recorte; bordas,
 * scroll ou pinça ajustam o zoom). A remoção fica no botão padrão
 * sobre a imagem.
 */
export const ImagePreview = ({
  imagePreview,
  crop,
  onCrop,
  onRemove,
}: ImagePreviewProps) => {
  const gestures = useCardCropGestures<HTMLDivElement>(
    {
      imageFocusX: crop.focusX,
      imageFocusY: crop.focusY,
      imageScale: crop.scale,
    },
    onCrop,
  );

  if (!imagePreview) return null;
  return (
    <Styled.ImagePreviewFrame
      role="img"
      aria-label="Prévia da imagem anexada. Arraste para ajustar o recorte; use scroll ou pinça para dar zoom."
      title="Arraste para ajustar o recorte"
      style={{ touchAction: 'none' }}
      ref={gestures.ref}
      onPointerDown={gestures.onPointerDown}
      onPointerMove={gestures.onPointerMove}
      onPointerUp={gestures.onPointerUp}
      onPointerCancel={gestures.onPointerCancel}
      onClickCapture={gestures.onClickCapture}
    >
      <Styled.ImagePreviewImg
        src={imagePreview}
        alt=""
        draggable={false}
        style={cardCropStyle({
          imageFocusX: crop.focusX,
          imageFocusY: crop.focusY,
          imageScale: crop.scale,
        })}
      />
      <RemoveAttachmentButton onClick={onRemove} />
    </Styled.ImagePreviewFrame>
  );
};
