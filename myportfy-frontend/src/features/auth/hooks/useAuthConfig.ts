import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '../../../shared/api/query-keys';
import { getAuthConfig } from '../api/config';

/** Configuração pública de auth; muda raramente, cache longo. */
export function useAuthConfig() {
  return useQuery({
    queryKey: queryKeys.authConfig,
    queryFn: getAuthConfig,
    staleTime: 5 * 60_000,
  });
}
