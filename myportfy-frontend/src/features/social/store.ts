import { create } from "zustand";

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
