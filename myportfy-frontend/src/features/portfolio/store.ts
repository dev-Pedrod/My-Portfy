import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { Portfolio } from './types';
import { PORTFOLIO_DRAFT_KEY } from '../auth/store';

type PortfolioDraftState = {
  /** Dono do rascunho; rascunho de outro usuário nunca é restaurado. */
  owner: string | null;
  draft: Portfolio | null;
  /** Estado salvo no servidor do qual o rascunho partiu. */
  base: Portfolio | null;
  dirty: boolean;
  setDraft: (
    owner: string | null,
    draft: Portfolio,
    dirty: boolean,
    base?: Portfolio | null,
  ) => void;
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
      base: null,
      dirty: false,
      setDraft: (owner, draft, dirty, base = null) =>
        set({ owner, draft, dirty, base }),
      clearDraft: () =>
        set({ owner: null, draft: null, base: null, dirty: false }),
    }),
    { name: PORTFOLIO_DRAFT_KEY },
  ),
);
