import { useEffect, useState } from 'react';
import { FaBan, FaVolumeMute, FaVolumeUp } from 'react-icons/fa';
import { MdBlock } from 'react-icons/md';

import { useBlockMute } from '../../hooks/useBlockMute';
import type { MuteDuration } from '../../types';
import { BlockMuteDialog } from './BlockMuteDialog';
import type { AuthorMenuProps } from './types';
import * as Styled from './styles';

/**
 * Itens Silenciar/Bloquear (e desfazer) com confirmação, para reusar
 * no menu do card e no menu próprio do autor. Silenciar é invisível
 * para o outro lado; bloquear explica as consequências antes.
 */
export const BlockMuteMenuItems = ({
  username,
  displayName,
  mutedByMe,
  blockedByMe,
  onChanged,
  onCloseMenu,
  plain,
}: AuthorMenuProps & { onCloseMenu?: () => void }) => {
  const { muted, blocked, mute, unmute, block, unblock, isPending } =
    useBlockMute(username, Boolean(mutedByMe), Boolean(blockedByMe));
  const [dialog, setDialog] = useState<'mute' | 'block' | null>(null);
  const [duration, setDuration] = useState<MuteDuration>('PERMANENT');
  const label = displayName ?? `@${username}`;

  useEffect(() => {
    if (!dialog) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDialog(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [dialog]);

  const run = async (action: () => Promise<unknown>) => {
    try {
      await action();
      setDialog(null);
      onCloseMenu?.();
      onChanged?.();
    } catch {
      // Sem toast (#790): nada muda na tela — o diálogo (quando há)
      // continua aberto e o estado segue o anterior.
    }
  };

  return (
    <>
      {muted ? (
        <Styled.MenuItem
          type="button"
          role="menuitem"
          $plain={plain}
          disabled={isPending}
          aria-label={`Dessilenciar ${label}`}
          onClick={(event) => {
            event.stopPropagation();
            void run(unmute);
          }}
        >
          <FaVolumeUp aria-hidden="true" />
          Dessilenciar @{username}
        </Styled.MenuItem>
      ) : (
        <Styled.MenuItem
          type="button"
          role="menuitem"
          $plain={plain}
          disabled={isPending}
          aria-label={`Silenciar ${label}`}
          onClick={(event) => {
            event.stopPropagation();
            setDialog('mute');
          }}
        >
          <FaVolumeMute aria-hidden="true" />
          Silenciar @{username}
        </Styled.MenuItem>
      )}
      {blocked ? (
        <Styled.MenuItem
          type="button"
          role="menuitem"
          $plain={plain}
          disabled={isPending}
          aria-label={`Desbloquear ${label}`}
          onClick={(event) => {
            event.stopPropagation();
            void run(unblock);
          }}
        >
          <FaBan aria-hidden="true" />
          Desbloquear @{username}
        </Styled.MenuItem>
      ) : (
        <Styled.MenuItem
          type="button"
          role="menuitem"
          $plain={plain}
          disabled={isPending}
          aria-label={`Bloquear ${label}`}
          onClick={(event) => {
            event.stopPropagation();
            setDialog('block');
          }}
        >
          <MdBlock aria-hidden="true" />
          Bloquear @{username}
        </Styled.MenuItem>
      )}

      {dialog && (
        <BlockMuteDialog
          kind={dialog}
          username={username}
          label={label}
          duration={duration}
          isPending={isPending}
          onDurationChange={setDuration}
          onCancel={() => setDialog(null)}
          onConfirmMute={() => void run(() => mute(duration))}
          onConfirmBlock={() => void run(block)}
        />
      )}
    </>
  );
};
