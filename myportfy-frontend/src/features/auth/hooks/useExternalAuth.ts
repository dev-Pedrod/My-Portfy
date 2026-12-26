import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '../../../shared/api/query-keys';
import {
  getExternalIdentities,
  getExternalProviders,
  unlinkExternalIdentity,
  type ExternalProviderName,
} from '../api/external';

/** Provedores habilitados; muda raramente, cache longo. */
export function useExternalProviders() {
  return useQuery({
    queryKey: queryKeys.externalProviders,
    queryFn: getExternalProviders,
    staleTime: 5 * 60_000,
  });
}

/** Contas conectadas do usuário logado. */
export function useExternalIdentities() {
  return useQuery({
    queryKey: queryKeys.externalIdentities,
    queryFn: getExternalIdentities,
    staleTime: 60_000,
  });
}

export function useUnlinkExternalIdentity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (provider: ExternalProviderName) =>
      unlinkExternalIdentity(provider),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.externalIdentities,
      });
    },
  });
}
