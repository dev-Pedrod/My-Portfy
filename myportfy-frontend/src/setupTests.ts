import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach } from "vitest";

import { useAuthStore } from "./features/auth/store";
import { useFeedUiStore } from "./features/feed/store";
import { usePortfolioDraftStore } from "./features/portfolio/store";

// Stores globais (toast, sessão, UI do feed, rascunho do editor)
// guardam estado entre testes: sem limpar, um teste contamina o
// próximo.
afterEach(() => {
  toast.dismiss();
  cleanup();
  localStorage.clear();
  useAuthStore.setState({ user: null, authenticated: false, loading: false });
  useFeedUiStore.setState({ filter: "all", search: "" });
  usePortfolioDraftStore.getState().clearDraft();
});
