import { useEffect, useReducer, useRef, useState } from 'react';

import { useEmailUnconfirmed } from '../../auth';
import {
  getPendingFollow,
  notifyEmailNotConfirmed,
  overlayFollow,
  setDesiredFollow,
  subscribeFollowQueue,
  type FollowSummary,
} from './queue';

/**
 * Liga um usuário alvo à fila de seguir (#792): o clique é
 * síncrono — registra o desired na fila e a pintura deriva do
 * overlay sobre o último estado confirmado do servidor (o meu
 * `following` e o contador de seguidores do alvo ajustado pelo meu
 * delta). A reconciliação chega por evento da fila: `applied` vira
 * o novo estado do servidor; `reverted` só derruba o overlay (a
 * pintura volta ao servidor, em silêncio).
 *
 * `userId` nulo (superfície sem publicId do alvo) desliga a fila: o
 * botão mostra o estado do servidor e o clique não enfileira.
 */
export function useQueuedFollow(
  userId: string | null,
  username: string,
  server: FollowSummary,
) {
  const [serverState, setServerState] = useState<FollowSummary>(server);
  const [, bump] = useReducer((value: number) => value + 1, 0);
  const serverRef = useRef(serverState);
  serverRef.current = serverState;

  const pending = userId ? getPendingFollow(userId) : undefined;
  const hasPending = pending !== undefined;

  // O pai recebeu dado novo do servidor (refetch, cache): ele vira a
  // referência — o overlay continua ancorado na base gravada na fila.
  // Com item pendente a prop NÃO é adotada (mesma invariante da
  // #807): um refetch no meio do voo pode trazer o contador já com o
  // meu gesto e o overlay somaria o delta de novo; o resumo
  // autoritativo chega pelo evento `applied` da fila.
  const serverKey = `${server.following}|${server.followerCount ?? ''}`;
  const lastServerKey = useRef(serverKey);
  useEffect(() => {
    if (hasPending) return;
    if (lastServerKey.current === serverKey) return;
    lastServerKey.current = serverKey;
    setServerState(server);
    // server entra pela chave serializada (objeto novo a cada render).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverKey, hasPending]);

  useEffect(() => {
    if (!userId) return;
    return subscribeFollowQueue((event) => {
      if (event.type === 'email-not-confirmed') return;
      if (event.userId !== userId) return;
      if (event.type === 'applied') {
        // Também no superseded: o resumo vira o estado do servidor
        // e o overlay por cima dele mantém o desired mais novo. Sem
        // contador no resumo, fica o último contador conhecido.
        setServerState({
          following: event.summary.following,
          followerCount:
            event.summary.followerCount ?? serverRef.current.followerCount,
        });
      }
      bump();
    });
  }, [userId]);

  const display = overlayFollow(serverState, pending);

  const emailUnconfirmed = useEmailUnconfirmed();

  const toggle = (): boolean => {
    if (!userId) return serverRef.current.following;
    // Sem e-mail confirmado, o clique nem enfileira (#1068):
    // avisa na hora e devolve o estado atual, sem virar o botão.
    if (emailUnconfirmed) {
      notifyEmailNotConfirmed();
      return serverRef.current.following;
    }
    // A fila é a fonte do estado atual — cliques em rajada no mesmo
    // tick não dependem de um render intermediário para enxergar o
    // desired anterior.
    const pendingNow = getPendingFollow(userId);
    const current = pendingNow
      ? pendingNow.desired
      : serverRef.current.following;
    const desired = !current;
    setDesiredFollow(
      userId,
      username,
      desired,
      pendingNow?.base ?? serverRef.current.following,
    );
    return desired;
  };

  return {
    followed: display.following,
    followerCount: display.followerCount,
    hasPending: pending !== undefined,
    toggle,
  };
}
