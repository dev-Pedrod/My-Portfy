export type AuthorMenuProps = {
  username: string;
  displayName?: string | null;
  mutedByMe?: boolean | null;
  blockedByMe?: boolean | null;
  /** Chamado após bloquear/desbloquear/silenciar/dessilenciar. */
  onChanged?: () => void;
  /**
   * Variante do cabeçalho do perfil (#1107): botão sem o círculo
   * ao redor, menu abrindo para baixo e itens em peso normal.
   * Sem a variante, vale o desenho dos cards (busca/portfólio).
   */
  plain?: boolean;
};
