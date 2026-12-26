import { useEffect, useReducer, useRef, useState } from 'react';

import type { ReactionType } from '../types';
import {
  getPendingReaction,
  overlaySummary,
  setDesiredReaction,
  subscribeReactionQueue,
  type ReactionSummary,
  type ReactionTarget,
} from './queue';

/**
 * Liga um alvo (post ou comentário) à fila de reações (#788): o
 * clique é síncrono — registra o desired na fila e a pintura deriva
 * do overlay sobre o último estado confirmado do servidor. A
 * reconciliação chega por evento da fila: `applied` vira o novo
 * estado do servidor; `reverted` só derruba o overlay (a pintura
 * volta ao servidor, em silêncio).
 */
export function useQueuedReaction(
  target: ReactionTarget | null,
  server: ReactionSummary,
) {
  const [serverState, setServerState] = useState<ReactionSummary>(server);
  const [, bump] = useReducer((value: number) => value + 1, 0);
  const serverRef = useRef(serverState);
  serverRef.current = serverState;

  const pending = target ? getPendingReaction(target) : undefined;
  const hasPending = pending !== undefined;

  // O pai recebeu dado novo do servidor (refetch, cache): ele vira a
  // referência — o overlay continua ancorado na base gravada na fila.
  // Com item pendente a prop NÃO é adotada (#807): nesse intervalo ela
  // está contaminada pelo patch otimista que o próprio consumidor
  // grava no cache (o valor exibido volta como "servidor" e o overlay
  // somava o delta de novo, em loop). O resumo autoritativo chega
  // pelo evento `applied` da fila; ao limpar o pendente, a prop mais
  // recente volta a ser adotada.
  const serverKey = `${server.mine ?? ''}|${server.count}|${server.types.join(',')}`;
  const lastServerKey = useRef(serverKey);
  useEffect(() => {
    if (hasPending) return;
    if (lastServerKey.current === serverKey) return;
    lastServerKey.current = serverKey;
    setServerState(server);
    // server entra pela chave serializada (arrays novos a cada render).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverKey, hasPending]);

  const targetKey = target ? `${target.kind}:${target.id}` : null;
  useEffect(() => {
    if (!target) return;
    return subscribeReactionQueue((event) => {
      if (event.type === 'email-not-confirmed') return;
      if (event.target.kind !== target.kind || event.target.id !== target.id)
        return;
      if (event.type === 'applied') {
        // Também no superseded: o resumo vira o estado do servidor
        // e o overlay por cima dele mantém o desired mais novo.
        setServerState(event.summary);
      }
      bump();
    });
    // target é identificado pela chave serializada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetKey]);

  const display = overlaySummary(serverState, pending);

  const toggle = (type: ReactionType) => {
    if (!target) return;
    // A fila é a fonte do estado atual — cliques em rajada no mesmo
    // tick não dependem de um render intermediário para enxergar o
    // desired anterior.
    const pendingNow = getPendingReaction(target);
    const currentMine = pendingNow
      ? pendingNow.desired
      : serverRef.current.mine;
    const desired = currentMine === type ? null : type;
    setDesiredReaction(
      target,
      desired,
      pendingNow?.base ?? serverRef.current.mine,
    );
  };

  return {
    myReaction: display.mine,
    reactionCount: display.count,
    reactionTypes: display.types,
    isLiked: display.mine !== null,
    hasPending: pending !== undefined,
    toggle,
  };
}
