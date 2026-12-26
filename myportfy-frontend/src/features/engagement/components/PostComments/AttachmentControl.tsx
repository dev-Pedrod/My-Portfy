import { BsCardImage } from 'react-icons/bs';

import { RemoveAttachmentButton } from '../../../../shared/ui/RemoveAttachmentButton';
import * as Styled from './styles';

type AttachmentButtonProps = {
  label: string;
  onAttach: (file: File | null) => void;
};

/** Botão discreto de anexar imagem/GIF, para a linha da barra do composer. */
export const AttachmentButton = ({
  label,
  onAttach,
}: AttachmentButtonProps) => (
  <Styled.FileLabel>
    <BsCardImage aria-hidden="true" size={22} />
    <input
      type="file"
      accept="image/jpeg,image/png,image/webp,image/gif"
      aria-label={label}
      onClick={(event) => {
        event.currentTarget.value = '';
      }}
      onChange={(event) => onAttach(event.target.files?.[0] ?? null)}
    />
  </Styled.FileLabel>
);

type AttachmentPreviewBlockProps = {
  file: File;
  preview: string;
  onRemove: () => void;
};

/** Prévia do anexo dentro da barra do composer, acima do campo de texto. */
export const AttachmentPreviewBlock = ({
  file,
  preview,
  onRemove,
}: AttachmentPreviewBlockProps) => (
  <Styled.AttachmentPreview>
    <img src={preview} alt="Pré-visualização do anexo" />
    <RemoveAttachmentButton onClick={onRemove} />
    <span>{file.name}</span>
  </Styled.AttachmentPreview>
);
