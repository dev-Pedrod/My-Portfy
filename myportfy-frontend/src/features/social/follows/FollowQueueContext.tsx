import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { queryKeys } from '../../../shared/api/query-keys';
import { FollowEmailNotice } from './FollowEmailNotice';
import {
  initFollowQueue,
  subscribeFollowQueue,
  type FollowQueueEvent,
} from './queue';

/**
 * Provider da fila de seguir (#792): acorda a fila na montagem,
 * reconcilia os caches quando o lote volta (o feed Seguindo e o
 * perfil/portfólio do alvo, como a mutation unitária fazia) e
 * guarda o aviso inline de e-mail não confirmado — disparado no
 * clique barrado (#1068) ou pelo 403 do lote — exibido pelo
 * `FollowEmailNotice` em posição fixa, porque o botão de seguir
 * mora em superfícies variadas.
 */

function reconcileCaches(
  queryClient: QueryClient,
  event: FollowQueueEvent,
): void {
  if (event.type !== 'applied') return;
  const username = event.username;
  // O feed Seguindo muda com o follow aplicado; o Geral não
  // precisa de refetch (o overlay sincroniza os botões dele).
  void queryClient.invalidateQueries({
    predicate: (query) =>
      query.queryKey[0] === 'feed' && query.queryKey.includes('following'),
  });
  void queryClient.invalidateQueries({
    queryKey: queryKeys.publicPortfolio(username),
  });
  void queryClient.invalidateQueries({
    queryKey: queryKeys.publicProfile(username),
  });
}

type FollowQueueContextValue = {
  /** E-mail não confirmado (clique barrado ou 403 do lote): a superfície mostra o aviso. */
  emailConfirmationNotice: boolean;
  dismissEmailConfirmationNotice: () => void;
};

const FollowQueueContext = createContext<FollowQueueContextValue | null>(null);

export function FollowQueueProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [emailConfirmationNotice, setEmailConfirmationNotice] = useState(false);

  useEffect(() => {
    initFollowQueue();
    return subscribeFollowQueue((event) => {
      if (event.type === 'email-not-confirmed') {
        setEmailConfirmationNotice(true);
        return;
      }
      reconcileCaches(queryClient, event);
    });
  }, [queryClient]);

  const value = useMemo<FollowQueueContextValue>(
    () => ({
      emailConfirmationNotice,
      dismissEmailConfirmationNotice: () => setEmailConfirmationNotice(false),
    }),
    [emailConfirmationNotice],
  );

  return (
    <FollowQueueContext.Provider value={value}>
      {children}
      <FollowEmailNotice />
    </FollowQueueContext.Provider>
  );
}

export function useFollowQueue(): FollowQueueContextValue {
  const context = useContext(FollowQueueContext);
  if (!context) {
    throw new Error('useFollowQueue precisa do FollowQueueProvider na árvore.');
  }
  return context;
}

/** Leitura tolerante: superfícies fora do provider somem em silêncio. */
export function useFollowQueueOptional(): FollowQueueContextValue | null {
  return useContext(FollowQueueContext);
}
