import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { queryKeys } from "../../../shared/api/query-keys";
import { resendConfirmationEmail } from "../../auth/api/auth";
import {
  changePassword,
  getCurrentUser,
  updateCurrentUser,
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

export function useResendConfirmationEmail() {
  return useMutation({
    mutationFn: () => resendConfirmationEmail(),
  });
}
