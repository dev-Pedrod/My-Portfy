import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { nextReactionSummary, type PostComment } from '../types';
import {
  getPendingReaction,
  initReactionQueue,
  overlaySummary,
  subscribeReactionQueue,
  type ReactionQueueEvent,
  type ReactionSummary,
} from './queue';

/**
 * Provider da fila de reações (#788): acorda a fila na montagem,
 * reconcilia os caches de comentários quando o lote volta (o fio de
 * comentários é dirigido pelo cache, sem estado local por item) e
 * guarda o aviso inline de e-mail não confirmado que o 403 do lote
 * dispara — quem exibe é a superfície do post.
 */

type CommentsCacheData = {
  items: PostComment[];
  threads?: Record<
    string,
    { items: PostComment[]; nextCursor: string | null; loaded: boolean }
  >;
};

function patchCachedComment(
  data: CommentsCacheData,
  id: string,
  patch: Partial<PostComment>,
): CommentsCacheData {
  const threads = data.threads
    ? Object.fromEntries(
        Object.entries(data.threads).map(([rootId, thread]) => [
          rootId,
          {
            ...thread,
            items: thread.items.map((item) =>
              item.publicId === id ? { ...item, ...patch } : item,
            ),
          },
        ]),
      )
    : undefined;
  return {
    ...data,
    items: data.items.map((item) =>
      item.publicId === id ? { ...item, ...patch } : item,
    ),
    threads,
  };
}

function summaryPatch(summary: ReactionSummary): Partial<PostComment> {
  return {
    reactedByMe: summary.mine !== null,
    myReaction: summary.mine,
    reactionCount: summary.count,
    reactionSummary: summary.summary,
  };
}

function reconcileCommentCaches(
  queryClient: QueryClient,
  event: ReactionQueueEvent,
): void {
  if (event.type !== 'applied' && event.type !== 'reverted') return;
  if (event.target.kind !== 'COMMENT') return;
  const id = event.target.id;
  queryClient.setQueriesData<CommentsCacheData>(
    { queryKey: ['comments'] },
    (data) => {
      if (!data) return data;
      if (event.type === 'applied') {
        if (!event.superseded) {
          return patchCachedComment(data, id, summaryPatch(event.summary));
        }
        // Clique durante o voo: o cache mostra o overlay do resumo
        // novo com o desired que continua pendente.
        const pending = getPendingReaction(event.target);
        const current =
          data.items.find((item) => item.publicId === id) ??
          Object.values(data.threads ?? {})
            .flatMap((thread) => thread.items)
            .find((item) => item.publicId === id);
        if (!pending || !current) return data;
        return patchCachedComment(
          data,
          id,
          summaryPatch(overlaySummary(event.summary, pending)),
        );
      }
      // Reversão: desfaz só o meu delta sobre o que o cache exibe.
      const current =
        data.items.find((item) => item.publicId === id) ??
        Object.values(data.threads ?? {})
          .flatMap((thread) => thread.items)
          .find((item) => item.publicId === id);
      if (!current) return data;
      const { desired, base } = event.pending;
      const count = Math.max(
        0,
        current.reactionCount - ((desired ? 1 : 0) - (base ? 1 : 0)),
      );
      return patchCachedComment(data, id, {
        reactedByMe: base !== null,
        myReaction: base,
        reactionCount: count,
        reactionSummary: nextReactionSummary(
          current.reactionSummary,
          desired,
          base,
          count,
        ),
      });
    },
  );
}

type ReactionQueueContextValue = {
  /** 403 EMAIL_NOT_CONFIRMED do lote: a superfície mostra o aviso. */
  emailConfirmationNotice: boolean;
  dismissEmailConfirmationNotice: () => void;
};

const ReactionQueueContext = createContext<ReactionQueueContextValue | null>(
  null,
);

export function ReactionQueueProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [emailConfirmationNotice, setEmailConfirmationNotice] = useState(false);

  useEffect(() => {
    initReactionQueue();
    return subscribeReactionQueue((event) => {
      if (event.type === 'email-not-confirmed') {
        setEmailConfirmationNotice(true);
        return;
      }
      reconcileCommentCaches(queryClient, event);
    });
  }, [queryClient]);

  const value = useMemo<ReactionQueueContextValue>(
    () => ({
      emailConfirmationNotice,
      dismissEmailConfirmationNotice: () => setEmailConfirmationNotice(false),
    }),
    [emailConfirmationNotice],
  );

  return (
    <ReactionQueueContext.Provider value={value}>
      {children}
    </ReactionQueueContext.Provider>
  );
}

export function useReactionQueue(): ReactionQueueContextValue {
  const context = useContext(ReactionQueueContext);
  if (!context) {
    throw new Error(
      'useReactionQueue precisa do ReactionQueueProvider na árvore.',
    );
  }
  return context;
}

/** Leitura tolerante: superfícies fora do provider somem em silêncio. */
export function useReactionQueueOptional(): ReactionQueueContextValue | null {
  return useContext(ReactionQueueContext);
}
