import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { queryKeys } from "../../../shared/api/query-keys";
import {
  changePassword,
  deleteProfilePicture,
  getCurrentUser,
  updateCurrentUser,
  uploadProfilePicture,
  type ChangePasswordData,
  type UpdateCurrentUserData,
} from "../api/user";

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

export function useChangePassword() {
  return useMutation({
    mutationFn: (data: ChangePasswordData) => changePassword(data),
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
    void queryClient.invalidateQueries({ queryKey: ["feed"] });
    void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    void queryClient.invalidateQueries({ queryKey: ["portfolio", "public"] });
    void queryClient.invalidateQueries({ queryKey: ["search"] });
    void queryClient.invalidateQueries({ queryKey: ["comments"] });
    void queryClient.invalidateQueries({ queryKey: ["reactors"] });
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
