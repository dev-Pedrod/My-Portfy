import { create } from 'zustand';

type FeedUiState = {
  filter: string;
  setFilter: (filter: string) => void;
};

/** Estado de UI do feed: sobrevive à navegação entre telas. */
export const useFeedUiStore = create<FeedUiState>()((set) => ({
  filter: 'all',
  setFilter: (filter) => set({ filter }),
}));
