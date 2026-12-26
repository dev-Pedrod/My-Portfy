import {
  useRef,
  useState,
  type ChangeEvent,
  type Dispatch,
  type SetStateAction,
} from 'react';

import {
  useDeleteProfilePicture,
  useUploadProfilePicture,
} from '../../hooks/useProfile';
import { getApiErrorMessage } from '../../../../shared/api/api-error';
import { LEGACY_DEFAULT_AVATAR_URL } from '../../../../shared/lib/avatar';
import type { User } from '../../../../shared/types/user';

type UseProfilePhotoOptions = {
  account: User | null;
  contextUser: User | null;
  setAccount: Dispatch<SetStateAction<User | null>>;
  setUser: (user: User) => void;
  showToast: (message: string, success: boolean) => void;
};

/**
 * Troca de foto do perfil: seleção com preview circular, confirmação
 * (upload) e remoção. O recorte quadrado é do back (cropSquare).
 */
export const useProfilePhoto = ({
  account,
  contextUser,
  setAccount,
  setUser,
  showToast,
}: UseProfilePhotoOptions) => {
  const uploadPhotoMutation = useUploadProfilePicture();
  const deletePhotoMutation = useDeleteProfilePicture();
  const [pendingPhoto, setPendingPhoto] = useState<{
    file: File;
    previewUrl: string;
  } | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const photoBusy =
    uploadPhotoMutation.isPending || deletePhotoMutation.isPending;
  const hasRealPhoto = Boolean(
    account?.profilePictureURL &&
    account.profilePictureURL !== LEGACY_DEFAULT_AVATAR_URL,
  );

  function clearPendingPhoto() {
    setPendingPhoto(null);
  }

  function onPhotoSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      showToast('Somente imagens PNG, JPG e WebP são permitidas.', false);
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      showToast('A imagem deve ter no máximo 15MB.', false);
      return;
    }
    // Preview circular antes de salvar; o recorte quadrado
    // centralizado é feito no back (cropSquare).
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPendingPhoto({ file, previewUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  }

  function applyPhotoUrl(profilePictureURL: string | undefined) {
    const merged: User = {
      ...contextUser,
      ...account,
      username: account?.username ?? contextUser?.username ?? '',
      email: account?.email ?? contextUser?.email ?? '',
      fullName: account?.fullName ?? contextUser?.fullName ?? '',
      profilePictureURL,
    };
    setAccount(merged);
    setUser(merged);
  }

  const handleConfirmPhoto = async () => {
    if (!pendingPhoto) return;
    try {
      const url = await uploadPhotoMutation.mutateAsync(pendingPhoto.file);
      applyPhotoUrl(url);
      clearPendingPhoto();
      showToast('Foto de perfil atualizada!', true);
    } catch (error) {
      showToast(
        getApiErrorMessage(
          error,
          'Não foi possível trocar a foto. Tente novamente.',
        ),
        false,
      );
    }
  };

  const handleRemovePhoto = async () => {
    try {
      await deletePhotoMutation.mutateAsync();
      applyPhotoUrl(undefined);
      clearPendingPhoto();
      showToast('Foto removida. Voltamos ao avatar padrão.', true);
    } catch (error) {
      showToast(
        getApiErrorMessage(
          error,
          'Não foi possível remover a foto. Tente novamente.',
        ),
        false,
      );
    }
  };

  return {
    pendingPhoto,
    photoInputRef,
    photoBusy,
    hasRealPhoto,
    uploadPending: uploadPhotoMutation.isPending,
    deletePending: deletePhotoMutation.isPending,
    onPhotoSelected,
    clearPendingPhoto,
    handleConfirmPhoto,
    handleRemovePhoto,
  };
};
