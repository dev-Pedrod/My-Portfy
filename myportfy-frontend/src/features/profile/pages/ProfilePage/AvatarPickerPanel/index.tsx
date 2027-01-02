import { useEffect } from 'react';
import { FaTimes, FaUpload } from 'react-icons/fa';

import type { AvatarSelection } from '../../../../../shared/lib/personas';
import { AvatarLibrary } from '../../../../../shared/ui/AvatarLibrary';
import * as Styled from './styles';

type AvatarPickerPanelProps = {
  /** Escolha atual: avatar do pacote, montado ou a bolinha. */
  value: AvatarSelection;
  onSelect: (selection: AvatarSelection) => void;
  /** Atalho para o seletor de arquivo que já existe na página. */
  onUploadPhoto: () => void;
  onClose: () => void;
};

/**
 * Painel de troca de avatar do perfil: enviar foto (o caminho de
 * sempre) ou escolher um avatar da biblioteca, com a bolinha
 * padrão como primeiro item da grade. No celular ele sobe como
 * folha de baixo; no desktop, painel central.
 */
export const AvatarPickerPanel = ({
  value,
  onSelect,
  onUploadPhoto,
  onClose,
}: AvatarPickerPanelProps) => {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <Styled.Overlay onClick={onClose}>
      <Styled.Panel
        role="dialog"
        aria-modal="true"
        aria-label="Trocar foto de perfil"
        onClick={(event) => event.stopPropagation()}
      >
        <Styled.Header>
          <h2>Foto de perfil</h2>
          <Styled.CloseButton
            type="button"
            aria-label="Fechar"
            onClick={onClose}
          >
            <FaTimes aria-hidden="true" />
          </Styled.CloseButton>
        </Styled.Header>
        <Styled.Body>
          <Styled.UploadButton type="button" onClick={onUploadPhoto}>
            <FaUpload aria-hidden="true" />
            Enviar foto
          </Styled.UploadButton>
          <Styled.SectionLabel>Ou escolha um avatar</Styled.SectionLabel>
          <AvatarLibrary
            value={value}
            confirmBeforeApply
            onSelect={(selection) => {
              onSelect(selection);
              onClose();
            }}
          />
        </Styled.Body>
      </Styled.Panel>
    </Styled.Overlay>
  );
};
