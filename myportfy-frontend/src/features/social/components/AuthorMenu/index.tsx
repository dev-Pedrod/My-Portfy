import { useEffect, useRef, useState } from 'react';
import { BsThreeDotsVertical } from 'react-icons/bs';

import { useAuth } from '../../../auth';
import { BlockMuteMenuItems } from './BlockMuteMenuItems';
import type { AuthorMenuProps } from './types';
import * as Styled from './styles';

export { BlockMuteMenuItems } from './BlockMuteMenuItems';
export type { AuthorMenuProps } from './types';

/**
 * Menu próprio do autor (três pontos) para portfólio e busca.
 * Não aparece para o próprio usuário nem para anônimo.
 */
export const AuthorMenu = (props: AuthorMenuProps) => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const label = props.displayName ?? `@${props.username}`;

  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => {
      // O diálogo de confirmação vive em portal fora do menu:
      // clicar nele não fecha (senão desmonta os itens no meio).
      if (
        event.target instanceof Element &&
        event.target.closest('[role="dialog"]')
      ) {
        return;
      }
      if (
        event.target instanceof Node &&
        wrapRef.current &&
        !wrapRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!user || user.username?.toLowerCase() === props.username.toLowerCase()) {
    return null;
  }

  return (
    <Styled.Wrap ref={wrapRef}>
      <Styled.MenuButton
        type="button"
        $plain={props.plain}
        aria-label={`Opções de ${label}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(event) => {
          event.stopPropagation();
          setOpen((value) => !value);
        }}
      >
        <BsThreeDotsVertical aria-hidden="true" />
      </Styled.MenuButton>
      {open && (
        <Styled.Menu
          role="menu"
          aria-label={`Opções de ${label}`}
          $plain={props.plain}
        >
          <BlockMuteMenuItems {...props} onCloseMenu={() => setOpen(false)} />
        </Styled.Menu>
      )}
    </Styled.Wrap>
  );
};
