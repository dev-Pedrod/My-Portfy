import { useState, type ChangeEvent, type RefObject } from 'react';
import { FaCamera } from 'react-icons/fa';

import {
  parseAvatarChoice,
  type AvatarSelection,
} from '../../../../shared/lib/personas';
import { useAvatarResolver } from '../../../../shared/ui/useAvatarResolver';
import type { User } from '../../../../shared/types/user';
import * as Styled from '../../components/account/styles';
import { AvatarPickerPanel } from './AvatarPickerPanel';

type ProfilePhotoSectionProps = {
  account: User | null;
  fallbackUser: User | null;
  pendingPhoto: { file: File; previewUrl: string } | null;
  hasRealPhoto: boolean;
  photoBusy: boolean;
  uploadPending: boolean;
  deletePending: boolean;
  inputRef: RefObject<HTMLInputElement | null>;
  onPhotoSelected: (event: ChangeEvent<HTMLInputElement>) => void;
  onConfirmPhoto: () => void;
  onCancelPhoto: () => void;
  onRemovePhoto: () => void;
  onSelectAvatar: (selection: AvatarSelection) => void;
};

/** Cabeçalho do card: foto com troca/remoção e nome do perfil. */
export const ProfilePhotoSection = ({
  account,
  fallbackUser,
  pendingPhoto,
  hasRealPhoto,
  photoBusy,
  uploadPending,
  deletePending,
  inputRef,
  onPhotoSelected,
  onConfirmPhoto,
  onCancelPhoto,
  onRemovePhoto,
  onSelectAvatar,
}: ProfilePhotoSectionProps) => {
  const avatarUrl = useAvatarResolver();
  // Tocar na foto (botão da câmera) abre o painel de avatar
  // (#1166): enviar foto ou escolher um da biblioteca. A escolha
  // salva na hora; o "Enviar foto" do painel cai no seletor de
  // arquivo de sempre.
  const [panelOpen, setPanelOpen] = useState(false);
  return (
    <Styled.ProfileHead>
      <Styled.AvatarWrap>
        <Styled.Avatar
          src={pendingPhoto?.previewUrl ?? avatarUrl(account ?? fallbackUser)}
          alt={
            pendingPhoto
              ? 'Pré-visualização da nova foto de perfil'
              : 'Foto de perfil'
          }
        />
        <Styled.CameraButton
          type="button"
          aria-label="Trocar foto de perfil"
          title="Trocar foto de perfil"
          disabled={photoBusy}
          onClick={() => setPanelOpen(true)}
        >
          <FaCamera aria-hidden />
        </Styled.CameraButton>
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          aria-label="Escolher nova foto de perfil"
          hidden
          onChange={onPhotoSelected}
        />
      </Styled.AvatarWrap>
      <div>
        <Styled.ProfileName>{account?.fullName}</Styled.ProfileName>
        <Styled.ProfileUsername>@{account?.username}</Styled.ProfileUsername>
        {pendingPhoto ? (
          <Styled.PhotoActions>
            <Styled.PhotoActionButton
              type="button"
              disabled={photoBusy}
              aria-busy={uploadPending || undefined}
              onClick={onConfirmPhoto}
            >
              {uploadPending ? 'Enviando...' : 'Usar esta foto'}
            </Styled.PhotoActionButton>
            <Styled.PhotoActionButton
              type="button"
              disabled={photoBusy}
              onClick={onCancelPhoto}
            >
              Cancelar
            </Styled.PhotoActionButton>
          </Styled.PhotoActions>
        ) : hasRealPhoto ? (
          <Styled.PhotoActions>
            <Styled.PhotoActionButton
              type="button"
              $danger
              disabled={photoBusy}
              aria-busy={deletePending || undefined}
              onClick={onRemovePhoto}
            >
              {deletePending ? 'Removendo...' : 'Remover foto'}
            </Styled.PhotoActionButton>
          </Styled.PhotoActions>
        ) : null}
      </div>
      {panelOpen && (
        <AvatarPickerPanel
          value={parseAvatarChoice((account ?? fallbackUser)?.avatarChoice)}
          onSelect={onSelectAvatar}
          onUploadPhoto={() => {
            setPanelOpen(false);
            inputRef.current?.click();
          }}
          onClose={() => setPanelOpen(false)}
        />
      )}
    </Styled.ProfileHead>
  );
};
