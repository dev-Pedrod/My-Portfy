import { useCallback, useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '../../../shared/api/query-keys';
import { getComments } from '../../engagement/api/interactions';
import { getPostById } from '../api/posts';

/**
 * Prefetch por intenção do detalhe da publicação (#629): o mouse
 * parado sobre o card (75ms, para a varredura rápida da rolagem não
 * disparar nada) ou o dedo encostando antecipa os dados do detalhe,
 * a primeira página de comentários e o chunk da tela. Abrir em
 * seguida encontra tudo em cache e não mostra esqueleto.
 *
 * Respeita o aparelho: com economia de dados ligada ou conexão 2G,
 * nada é antecipado — o clique paga a busca como antes.
 */
type NetworkInformationLike = {
  saveData?: boolean;
  effectiveType?: string;
};

export function prefetchAllowed(): boolean {
  const connection = (
    navigator as Navigator & { connection?: NetworkInformationLike }
  ).connection;
  if (!connection) return true;
  if (connection.saveData) return false;
  return (
    connection.effectiveType !== '2g' && connection.effectiveType !== 'slow-2g'
  );
}

const INTENT_DWELL_MS = 75;

export function usePostIntentPrefetch(publicId: string | undefined) {
  const queryClient = useQueryClient();
  const timerRef = useRef<number | null>(null);
  const doneRef = useRef(false);

  const run = useCallback(() => {
    if (!publicId || doneRef.current || !prefetchAllowed()) return;
    doneRef.current = true;
    void queryClient.prefetchQuery({
      queryKey: queryKeys.post(publicId),
      queryFn: () => getPostById(publicId),
      staleTime: 30_000,
    });
    void queryClient.prefetchQuery({
      queryKey: queryKeys.comments(publicId, 'recent'),
      queryFn: async () => {
        const page = await getComments(publicId, null, 'recent');
        return { ...page, threads: {} };
      },
      staleTime: 15_000,
    });
    void import('../components/PostDetailModal');
  }, [publicId, queryClient]);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const onPointerEnter = useCallback(() => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(run, INTENT_DWELL_MS);
  }, [run]);

  const onPointerLeave = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const onTouchStart = useCallback(() => {
    run();
  }, [run]);

  if (!publicId) return {};
  return { onPointerEnter, onPointerLeave, onTouchStart };
}
