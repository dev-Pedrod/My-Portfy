import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '../../../shared/api/query-keys';
import { getPostById } from '../api/posts';

/** Publicação do modal de detalhe; cache curto, reação invalida o feed. */
export function usePostDetail(id: number) {
  return useQuery({
    queryKey: queryKeys.post(id),
    queryFn: () => getPostById(id),
    enabled: Number.isFinite(id) && id > 0,
    staleTime: 30_000,
  });
}
