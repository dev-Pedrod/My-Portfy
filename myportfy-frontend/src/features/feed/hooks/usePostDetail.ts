import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '../../../shared/api/query-keys';
import { getPostById } from '../api/posts';

/** Publicação do modal de detalhe; cache curto, reação invalida o feed. */
export function usePostDetail(id: string) {
  return useQuery({
    queryKey: queryKeys.post(id),
    queryFn: () => getPostById(id),
    enabled: id.length > 0,
    staleTime: 30_000,
  });
}
