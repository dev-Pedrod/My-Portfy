import { create } from "zustand";

type FeedUiState = {
  filter: string;
  search: string;
  setFilter: (filter: string) => void;
  setSearch: (search: string) => void;
};

/** Estado de UI do feed: sobrevive à navegação entre telas. */
export const useFeedUiStore = create<FeedUiState>()((set) => ({
  filter: "all",
  search: "",
  setFilter: (filter) => set({ filter }),
  setSearch: (search) => set({ search }),
}));
