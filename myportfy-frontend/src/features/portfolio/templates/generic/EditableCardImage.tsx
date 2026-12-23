import { FaCamera } from 'react-icons/fa';

import { cardCropStyle, type CardCrop } from '../../card-crop';
import type { PortfolioItem } from '../../types';
import * as Styled from './styles';
import { useCardCropGestures } from './useCardCropGestures';

type EditableCardImageProps = {
  item: PortfolioItem;
  imageUrl: string;
  srcSet?: string;
  uploading: boolean;
  label: string;
  onPick: () => void;
  onCrop: (crop: CardCrop) => void;
};

/**
 * Imagem do card no editor (#519): clique limpo troca a foto; os
 * gestos de ajuste do recorte (arrastar, bordas, scroll, pinça)
 * ficam por cima sem roubar o clique.
 */
export const EditableCardImage = ({
  item,
  imageUrl,
  srcSet,
  uploading,
  label,
  onPick,
  onCrop,
}: EditableCardImageProps) => {
  const gestures = useCardCropGestures(item, onCrop);
  return (
    <Styled.CardImageButton
      type="button"
      disabled={uploading}
      aria-label={label}
      title="Arraste para ajustar o recorte; clique para trocar a foto"
      onClick={onPick}
      style={{ touchAction: 'none' }}
      ref={gestures.ref}
      onPointerDown={gestures.onPointerDown}
      onPointerMove={gestures.onPointerMove}
      onPointerUp={gestures.onPointerUp}
      onPointerCancel={gestures.onPointerCancel}
      onClickCapture={gestures.onClickCapture}
    >
      <img
        src={imageUrl}
        srcSet={srcSet}
        sizes="(max-width: 768px) 90vw, 400px"
        alt=""
        style={cardCropStyle(item)}
        draggable={false}
      />
      <span>
        <FaCamera aria-hidden="true" />
        {uploading ? 'Enviando...' : 'Trocar foto'}
      </span>
    </Styled.CardImageButton>
  );
};
