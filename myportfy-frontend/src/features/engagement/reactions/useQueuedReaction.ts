import { useEffect, useReducer, useRef, useState } from 'react';

import { useEmailUnconfirmed } from '../../auth';
import type { ReactionSummaryGroup } from '../types';
import {
  getPendingReaction,
  notifyEmailNotConfirmed,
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

  const display = overlaySummary(serverState, pending);
  const displayKey = summaryKey(display);

  // O pai recebeu dado novo do servidor (refetch, cache): ele vira a
  // referência — o overlay continua ancorado na base gravada na fila.
  // Com item pendente a prop NÃO é adotada (#807): nesse intervalo ela
  // está contaminada pelo patch otimista que o próprio consumidor
  // grava no cache (o valor exibido volta como "servidor" e o overlay
  // somava o delta de novo, em loop). O resumo autoritativo chega
  // pelo evento `applied` da fila; ao limpar o pendente, a prop mais
  // recente volta a ser adotada.
  //
  // E prop igual ao último display NÃO é adotada (#830): é o eco da
  // nossa própria pintura voltando pelo cache. Na reversão do lote
  // (descarte definitivo), o cache ainda guarda o otimista quando o
  // pendente limpa; adotar esse eco como "servidor" desfazia a
  // reversão, o efeito de exibição do consumidor regravava o valor
  // revertido no cache, a adoção lia de novo — os dois efeitos se
  // perseguiam em loop infinito de render (a barra piscando entre
  // reagido/não reagido e a página branca). Dado genuíno novo difere
  // do último display; eco, não.
  const serverKey = summaryKey(server);
  const lastServerKey = useRef(serverKey);
  const lastDisplayKey = useRef(displayKey);
  useEffect(() => {
    if (hasPending) return;
    if (lastServerKey.current === serverKey) return;
    if (lastDisplayKey.current === serverKey) return;
    lastServerKey.current = serverKey;
    setServerState(server);
    // server entra pela chave serializada (arrays novos a cada render).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverKey, hasPending]);

  // Registra o display DEPOIS da adoção: dentro do mesmo commit, a
  // adoção compara a prop com o display do commit anterior — é ele
  // que o cache está ecoando.
  useEffect(() => {
    lastDisplayKey.current = displayKey;
  });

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

  const emailUnconfirmed = useEmailUnconfirmed();

  const toggle = (emoji: string) => {
    if (!target) return;
    // Sem e-mail confirmado, o clique nem enfileira (#1068): o
    // front já sabe que o lote seria recusado, então avisa na
    // hora e a reação não chega a aparecer como aplicada.
    if (emailUnconfirmed) {
      notifyEmailNotConfirmed();
      return;
    }
    // A fila é a fonte do estado atual — cliques em rajada no mesmo
    // tick não dependem de um render intermediário para enxergar o
    // desired anterior.
    const pendingNow = getPendingReaction(target);
    const currentMine = pendingNow
      ? pendingNow.desired
      : serverRef.current.mine;
    const desired = currentMine === emoji ? null : emoji;
    setDesiredReaction(
      target,
      desired,
      pendingNow?.base ?? serverRef.current.mine,
    );
  };

  return {
    myReaction: display.mine,
    reactionCount: display.count,
    reactionSummary: display.summary,
    isLiked: display.mine !== null,
    hasPending: pending !== undefined,
    toggle,
  };
}

/** Chave serializada do resumo, para comparar servidor × exibição. */
function summaryKey(summary: {
  mine: string | null;
  count: number;
  summary: ReactionSummaryGroup[];
}): string {
  const groups = summary.summary
    .map((group) => `${group.emoji}:${group.count}`)
    .join(',');
  return `${summary.mine ?? ''}|${summary.count}|${groups}`;
}
