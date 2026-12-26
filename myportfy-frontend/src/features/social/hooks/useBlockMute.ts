import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { useCallback } from 'react';

import { queryKeys } from '../../../shared/api/query-keys';
import {
  blockUser,
  getBlockMuteList,
  muteUser,
  unblockUser,
  unmuteUser,
} from '../api/block-mute';
import { discardPendingFollowByUsername } from '../follows/queue';
import { useBlockMuteUiStore } from '../store';
import type { BlockMuteKind, MuteDuration } from '../types';

/**
 * Estado de silêncio/bloqueio de uma pessoa para quem olha, com
 * invalidação das superfícies que filtram por ele (feed, busca,
 * notificações, portfólio e listas das configurações). O servidor
 * é a fonte da verdade; aqui só reconcilia a tela.
 */
export function useBlockMute(
  username: string,
  initialMuted = false,
  initialBlocked = false,
) {
  const queryClient = useQueryClient();
  const override = useBlockMuteUiStore(
    (state) => state.overrides[username.toLowerCase()],
  );
  const setOverride = useBlockMuteUiStore((state) => state.setOverride);
  const muted = override?.muted ?? initialMuted;
  const blocked = override?.blocked ?? initialBlocked;

  const invalidate = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['feed'] });
    void queryClient.invalidateQueries({ queryKey: ['search'] });
    void queryClient.invalidateQueries({
      queryKey: queryKeys.notifications,
    });
    void queryClient.invalidateQueries({ queryKey: ['block-mute'] });
    void queryClient.invalidateQueries({ queryKey: ['follow-list'] });
    void queryClient.invalidateQueries({
      queryKey: queryKeys.publicPortfolio(username),
    });
  }, [queryClient, username]);

  const muteMutation = useMutation({
    mutationFn: (duration: MuteDuration) => muteUser(username, duration),
    onSuccess: (state) => {
      setOverride(username, { muted: state.mutedByMe });
      invalidate();
    },
  });
  const unmuteMutation = useMutation({
    mutationFn: () => unmuteUser(username),
    onSuccess: (state) => {
      setOverride(username, { muted: state.mutedByMe });
      invalidate();
    },
  });
  const blockMutation = useMutation({
    mutationFn: () => blockUser(username),
    onSuccess: (state) => {
      setOverride(username, { blocked: state.blockedByMe });
      // Bloquear remove os follows dos dois lados no servidor e
      // descarta o gesto de seguir pendente da fila (#792): o lote
      // o descartaria do mesmo jeito, sem esperar o flush.
      discardPendingFollowByUsername(username);
      invalidate();
    },
  });
  const unblockMutation = useMutation({
    mutationFn: () => unblockUser(username),
    onSuccess: (state) => {
      setOverride(username, { blocked: state.blockedByMe });
      invalidate();
    },
  });

  return {
    muted,
    blocked,
    mute: (duration: MuteDuration) => muteMutation.mutateAsync(duration),
    unmute: () => unmuteMutation.mutateAsync(),
    block: () => blockMutation.mutateAsync(),
    unblock: () => unblockMutation.mutateAsync(),
    isPending:
      muteMutation.isPending ||
      unmuteMutation.isPending ||
      blockMutation.isPending ||
      unblockMutation.isPending,
  };
}

/** Lista de silenciados/bloqueados das configurações, por cursor. */
export function useBlockMuteList(kind: BlockMuteKind) {
  return useInfiniteQuery({
    queryKey: queryKeys.blockMuteList(kind),
    queryFn: ({ pageParam }) => getBlockMuteList(kind, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    staleTime: 30_000,
  });
}
