import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '../../../shared/api/query-keys';
import {
  cancelEmailChange,
  changePassword,
  deleteProfilePicture,
  getCurrentUser,
  requestEmailChange,
  updateCurrentUser,
  uploadProfilePicture,
  type ChangePasswordData,
  type UpdateCurrentUserData,
} from '../api/user';

/** Usuário logado com cache compartilhado entre Perfil e Configurações. */
export function useCurrentUser() {
  return useQuery({
    queryKey: queryKeys.currentUser,
    queryFn: getCurrentUser,
    staleTime: 60_000,
  });
}

export function useUpdateCurrentUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: UpdateCurrentUserData) => updateCurrentUser(data),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.currentUser, updated);
    },
  });
}

/**
 * Trocar o avatar escolhido (#1166) afeta todo lugar que exibe
 * avatar, como a foto: atualiza o usuário atual e invalida as
 * mesmas superfícies.
 */
export function useUpdateAvatarChoice() {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateAvatarQueries();
  return useMutation({
    mutationFn: (data: UpdateCurrentUserData) => updateCurrentUser(data),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.currentUser, updated);
      invalidate();
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (data: ChangePasswordData) => changePassword(data),
  });
}

/** Abrir a troca de e-mail muda o "me" (pendente + etapa) (#1057). */
export function useRequestEmailChange() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { newEmail: string; currentPassword: string }) =>
      requestEmailChange(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.currentUser });
    },
  });
}

/** Cancelar a troca limpa o pendente do "me" (#1057). */
export function useCancelEmailChange() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => cancelEmailChange(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.currentUser });
    },
  });
}

/**
 * Trocar/remover a foto afeta todo lugar que exibe avatar: invalida
 * feed, notificações, portfólio público e busca para a foto nova
 * aparecer sem relogar. O usuário atual é atualizado na página.
 */
function useInvalidateAvatarQueries() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ['feed'] });
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    void queryClient.invalidateQueries({ queryKey: ['portfolio', 'public'] });
    void queryClient.invalidateQueries({ queryKey: ['search'] });
    void queryClient.invalidateQueries({ queryKey: ['comments'] });
    void queryClient.invalidateQueries({ queryKey: ['reactors'] });
  };
}

export function useUploadProfilePicture() {
  const invalidate = useInvalidateAvatarQueries();
  return useMutation({
    mutationFn: (file: File) => uploadProfilePicture(file),
    onSuccess: invalidate,
  });
}

export function useDeleteProfilePicture() {
  const invalidate = useInvalidateAvatarQueries();
  return useMutation({
    mutationFn: () => deleteProfilePicture(),
    onSuccess: invalidate,
  });
}
