import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { Portfolio } from "./types";

type PortfolioDraftState = {
  /** Dono do rascunho; rascunho de outro usuário nunca é restaurado. */
  owner: string | null;
  draft: Portfolio | null;
  dirty: boolean;
  setDraft: (owner: string | null, draft: Portfolio, dirty: boolean) => void;
  clearDraft: () => void;
};

/**
 * Rascunho do editor persistido localmente: fechar a aba no meio da
 * edição não perde o trabalho. Salvar limpa o rascunho.
 */
export const usePortfolioDraftStore = create<PortfolioDraftState>()(
  persist(
    (set) => ({
      owner: null,
      draft: null,
      dirty: false,
      setDraft: (owner, draft, dirty) => set({ owner, draft, dirty }),
      clearDraft: () => set({ owner: null, draft: null, dirty: false }),
    }),
    { name: "my-portfy:_portfolio-draft" },
  ),
);
