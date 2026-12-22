import { TextComponent } from '../../../../shared/ui/TextComponent';
import * as Styled from './styles';

type ImagePreviewProps = {
  imagePreview: string | null;
  fileName: string | null;
  onRemove: () => void;
};

/** Prévia da imagem anexada, com remoção. */
export const ImagePreview = ({
  imagePreview,
  fileName,
  onRemove,
}: ImagePreviewProps) => {
  if (!imagePreview) return null;
  return (
    <Styled.ImagePreviewDiv>
      <Styled.RemoveImageButton
        type="button"
        aria-label="Remover imagem anexada"
        title="Remover imagem"
        onClick={onRemove}
      >
        <Styled.ImageTrash aria-hidden="true" />
      </Styled.RemoveImageButton>
      <Styled.ImagePreview src={imagePreview} alt="" />
      {fileName && (
        <TextComponent>{`${fileName.substring(0, 36)}...`}</TextComponent>
      )}
    </Styled.ImagePreviewDiv>
  );
};
