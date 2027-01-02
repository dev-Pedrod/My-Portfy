export type AuthorMenuProps = {
  username: string;
  displayName?: string | null;
  mutedByMe?: boolean | null;
  blockedByMe?: boolean | null;
  /** Chamado após bloquear/desbloquear/silenciar/dessilenciar. */
  onChanged?: () => void;
};
