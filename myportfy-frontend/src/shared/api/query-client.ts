import { QueryClient } from "@tanstack/react-query";

import { getApiStatus } from "./api-error";

/**
 * Cache do estado do servidor. Leitura pode repetir uma vez em erro
 * transitório (nunca em 4xx, que não muda com retry); mutação nunca
 * repete sozinha, para não duplicar escrita.
 */
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          const status = getApiStatus(error);
          if (status !== undefined && status >= 400 && status < 500) {
            return false;
          }
          return failureCount < 1;
        },
      },
      mutations: { retry: false },
    },
  });
}

export const queryClient = createQueryClient();
