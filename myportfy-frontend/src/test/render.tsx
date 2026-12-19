import type { ReactElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ThemeProvider } from "styled-components";

import { useAuthStore, type AuthState } from "../features/auth/store";
import { theme } from "../shared/ui/styles/theme";

/** Renderiza com tema, router e cache isolado, como a aplicação real. */
export function renderWithProviders(ui: ReactElement, initialPath = "/") {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={[initialPath]}>{ui}</MemoryRouter>
      </ThemeProvider>
    </QueryClientProvider>,
  );
}

/** Semeia a sessão na store antes de renderizar (substitui o provider). */
export function seedAuth(state: AuthState) {
  useAuthStore.setState(state);
  return null;
}
