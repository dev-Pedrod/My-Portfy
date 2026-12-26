import { create } from 'zustand';

/**
 * O override otimista de seguir saiu na #792: quem sincroniza os
 * botões de uma pessoa agora é a fila de seguir
 * (`features/social/follows/`), fonte única do estado pendente.
 */
type BlockMuteUiState = {
  /**
   * Estado de silêncio/bloqueio por username após agir: o menu fecha
   * e reabre em outro lugar (card, portfólio, busca) antes do
   * refetch; o override mantém todos em sincronia (O(1)).
   */
  overrides: Record<string, { muted?: boolean; blocked?: boolean }>;
  setOverride: (
    username: string,
    patch: { muted?: boolean; blocked?: boolean },
  ) => void;
};

export const useBlockMuteUiStore = create<BlockMuteUiState>()((set) => ({
  overrides: {},
  setOverride: (username, patch) =>
    set((state) => ({
      overrides: {
        ...state.overrides,
        [username.toLowerCase()]: {
          ...state.overrides[username.toLowerCase()],
          ...patch,
        },
      },
    })),
}));
