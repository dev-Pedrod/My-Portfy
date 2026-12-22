import { create } from 'zustand';

type FollowUiState = {
  /**
   * Estado otimista por username: o mesmo botão aparece no feed, na
   * busca, no portfólio e nas listas; o override mantém todos em
   * sincronia sem refetch (O(1) por leitura/escrita).
   */
  overrides: Record<string, boolean>;
  setOverride: (username: string, followed: boolean) => void;
};

export const useFollowUiStore = create<FollowUiState>()((set) => ({
  overrides: {},
  setOverride: (username, followed) =>
    set((state) => ({
      overrides: { ...state.overrides, [username.toLowerCase()]: followed },
    })),
}));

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
