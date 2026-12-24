import { RemoveAttachmentButton } from '../../../../shared/ui/RemoveAttachmentButton';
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
      <Styled.ImagePreview src={imagePreview} alt="" />
      {fileName && (
        <TextComponent>{`${fileName.substring(0, 36)}...`}</TextComponent>
      )}
      <RemoveAttachmentButton onClick={onRemove} />
    </Styled.ImagePreviewDiv>
  );
};
