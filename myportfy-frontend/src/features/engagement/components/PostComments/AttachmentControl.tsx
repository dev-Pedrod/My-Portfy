import { BsCardImage } from 'react-icons/bs';
import { IoClose } from 'react-icons/io5';

import * as Styled from './styles';

type AttachmentControlProps = {
  label: string;
  file: File | null;
  preview: string | null;
  onAttach: (file: File | null) => void;
};

/** Anexar imagem/GIF ao comentário ou à resposta, com prévia e remoção. */
export const AttachmentControl = ({
  label,
  file,
  preview,
  onAttach,
}: AttachmentControlProps) => (
  <>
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
    {file && preview && (
      <Styled.AttachmentPreview>
        <img src={preview} alt="Pré-visualização do anexo" />
        <Styled.RemoveAttachment
          type="button"
          aria-label="Remover imagem anexada"
          title="Remover imagem"
          onClick={() => onAttach(null)}
        >
          <IoClose aria-hidden="true" size={18} />
        </Styled.RemoveAttachment>
        <span>{file.name}</span>
      </Styled.AttachmentPreview>
    )}
  </>
);
