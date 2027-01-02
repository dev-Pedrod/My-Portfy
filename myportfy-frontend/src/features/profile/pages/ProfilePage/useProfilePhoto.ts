import {
  useRef,
  useState,
  type ChangeEvent,
  type Dispatch,
  type SetStateAction,
} from 'react';

import { useQueryClient } from '@tanstack/react-query';

import {
  useDeleteProfilePicture,
  useUpdateAvatarChoice,
  useUploadProfilePicture,
} from '../../hooks/useProfile';
import { getApiErrorMessage } from '../../../../shared/api/api-error';
import { queryKeys } from '../../../../shared/api/query-keys';
import { LEGACY_DEFAULT_AVATAR_URL } from '../../../../shared/lib/avatar';
import {
  serializeAvatarChoice,
  type AvatarSelection,
} from '../../../../shared/lib/personas';
import type { User } from '../../../../shared/types/user';
import type { BurnResult } from '../../../../shared/ui/AttachEditor/burn';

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
  const queryClient = useQueryClient();
  const uploadPhotoMutation = useUploadProfilePicture();
  const deletePhotoMutation = useDeleteProfilePicture();
  const avatarChoiceMutation = useUpdateAvatarChoice();

  // A página pública do perfil (/u/<username>) lê outra query: sem
  // invalidar, ela segue servindo a foto/avatar antigos do cache e
  // a troca só aparece depois de recarregar a página (#1166).
  function refreshPublicProfile() {
    const username = account?.username ?? contextUser?.username;
    if (username) {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.publicProfile(username),
      });
    }
  }
  const [pendingPhoto, setPendingPhoto] = useState<{
    file: File;
    previewUrl: string;
  } | null>(null);
  // Editor ao anexar (#1041, fluxo do LinkedIn): a foto escolhida
  // abre o editor antes de virar pendente; o "Avançar" entrega a
  // foto queimada (ou a original, sem edição) e o preview de
  // confirmação segue o fluxo de hoje. Fechar descarta a troca.
  const [photoEditor, setPhotoEditor] = useState<{
    file: File;
    url: string;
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
    // A foto vai primeiro ao editor (#1041); o preview circular
    // de confirmação vem depois do "Avançar". O recorte quadrado
    // centralizado segue no back (cropSquare) para o que o
    // editor entregar.
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoEditor({ file, url: reader.result });
      }
    };
    reader.readAsDataURL(file);
  }

  function donePhotoEditor(burned: Map<string, BurnResult>) {
    if (!photoEditor) return;
    const result = burned.get('foto');
    if (result) {
      setPendingPhoto({ file: result.file, previewUrl: result.dataUrl });
    } else {
      setPendingPhoto({ file: photoEditor.file, previewUrl: photoEditor.url });
    }
    setPhotoEditor(null);
  }

  function closePhotoEditor() {
    setPhotoEditor(null);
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
      refreshPublicProfile();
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

  /**
   * Escolha de avatar no painel (#1166): salva pelo PUT /users/me
   * (a bolinha é a string vazia, que limpa a escolha) e aplica a
   * resposta na conta e no contexto, como a edição do perfil faz.
   * Escolher um avatar substitui a foto atual: com foto salva, ela
   * é removida na mesma ação, senão a escolha ficava salva sem
   * aparecer em lugar nenhum (a foto vencia na exibição).
   */
  const handleSelectAvatar = async (selection: AvatarSelection) => {
    try {
      const updated = await avatarChoiceMutation.mutateAsync({
        fullName: account?.fullName ?? contextUser?.fullName ?? '',
        avatarChoice: serializeAvatarChoice(selection) ?? '',
        ...(account?.version !== undefined ? { version: account.version } : {}),
      });
      const merged: User = {
        ...contextUser,
        ...account,
        ...updated,
        username:
          updated?.username ?? account?.username ?? contextUser?.username ?? '',
        email: updated?.email ?? account?.email ?? contextUser?.email ?? '',
        fullName: updated?.fullName ?? account?.fullName ?? '',
      };
      setAccount(merged);
      setUser(merged);
      refreshPublicProfile();
      if (hasRealPhoto) {
        try {
          await deletePhotoMutation.mutateAsync();
          setAccount({ ...merged, profilePictureURL: undefined });
          setUser({ ...merged, profilePictureURL: undefined });
          refreshPublicProfile();
        } catch {
          showToast(
            'Avatar salvo, mas a foto atual continua aparecendo. Remova a foto para usar o avatar.',
            false,
          );
          return;
        }
      }
      showToast('Avatar atualizado!', true);
    } catch (error) {
      showToast(
        getApiErrorMessage(
          error,
          'Não foi possível trocar o avatar. Tente novamente.',
        ),
        false,
      );
    }
  };

  const handleRemovePhoto = async () => {
    try {
      await deletePhotoMutation.mutateAsync();
      applyPhotoUrl(undefined);
      refreshPublicProfile();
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
    photoEditor,
    donePhotoEditor,
    closePhotoEditor,
    photoInputRef,
    photoBusy,
    hasRealPhoto,
    uploadPending: uploadPhotoMutation.isPending,
    deletePending: deletePhotoMutation.isPending,
    avatarPending: avatarChoiceMutation.isPending,
    onPhotoSelected,
    clearPendingPhoto,
    handleConfirmPhoto,
    handleRemovePhoto,
    handleSelectAvatar,
  };
};
