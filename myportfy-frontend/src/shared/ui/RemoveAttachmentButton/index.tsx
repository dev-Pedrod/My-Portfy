import { IoClose } from 'react-icons/io5';

import * as Styled from './styles';

type RemoveAttachmentButtonProps = {
  onClick: () => void;
};

/**
 * Botão padrão de remover a imagem/GIF anexada, no canto superior
 * direito da prévia — o mesmo nos composers de comentário e de
 * publicação (#635).
 */
export const RemoveAttachmentButton = ({
  onClick,
}: RemoveAttachmentButtonProps) => (
  <Styled.RemoveButton
    type="button"
    aria-label="Remover imagem anexada"
    title="Remover imagem"
    onClick={onClick}
  >
    <IoClose aria-hidden="true" size={12} />
  </Styled.RemoveButton>
);
