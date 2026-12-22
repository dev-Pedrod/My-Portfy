import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { queryKeys } from '../../../shared/api/query-keys';
import { searchAll } from '../api/search';
import type { SearchType } from '../types/search';

export function useSearch(q: string, type: SearchType, page: number) {
  return useQuery({
    queryKey: queryKeys.search(q, type, page),
    queryFn: () => searchAll(q, type, page),
    enabled: q.trim().length >= 2,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
}
