import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuthContext, type AuthContextValue } from "../../../contexts/auth";
import { ToastProvider } from "../../../shared/ui/toast";
import { applyTemplatePreset } from "../../../service/portfolio.service";
import { renderWithProviders } from "../../../test/render";
import { TemplatesSection } from ".";

vi.mock("../../../service/portfolio.service", () => ({
  applyTemplatePreset: vi.fn(),
}));

const loggedIn: AuthContextValue = {
  user: { username: "maria" } as AuthContextValue["user"],
  authenticated: true,
  loading: false,
  login: vi.fn(async () => undefined),
  logout: vi.fn(async () => undefined),
  setUser: vi.fn(),
};

const loggedOut: AuthContextValue = {
  ...loggedIn,
  user: null,
  authenticated: false,
};

function renderSection(auth: AuthContextValue) {
  return renderWithProviders(
    <AuthContext.Provider value={auth}>
      <ToastProvider>
        <Routes>
          <Route path="/" element={<TemplatesSection />} />
          <Route path="/editor" element={<p>Editor aberto</p>} />
          <Route path="/signup" element={<p>Cadastro aberto</p>} />
        </Routes>
      </ToastProvider>
    </AuthContext.Provider>,
    "/",
  );
}

describe("TemplatesSection (#59)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(applyTemplatePreset).mockResolvedValue({} as never);
  });

  it("logado: aplica o preset do template e navega ao editor com toast", async () => {
    renderSection(loggedIn);

    const buttons = screen.getAllByRole("button", {
      name: /usar este template/i,
    });
    expect(buttons).toHaveLength(4);

    // Segundo card: Criativo (coral + Montserrat/Open Sans).
    await userEvent.click(buttons[1]);

    expect(applyTemplatePreset).toHaveBeenCalledTimes(1);
    expect(applyTemplatePreset).toHaveBeenCalledWith({
      accentColor: "#FF8A7A",
      headingFont: "Montserrat",
      bodyFont: "Open Sans",
    });
    expect(await screen.findByText("Editor aberto")).toBeInTheDocument();
    expect(
      screen.getByText(/template criativo aplicado/i),
    ).toBeInTheDocument();
  });

  it("logado: erro ao aplicar mostra toast e nao navega", async () => {
    vi.mocked(applyTemplatePreset).mockRejectedValue({
      isAxiosError: true,
      response: { status: 500, data: { message: "Falha no servidor." } },
    });

    renderSection(loggedIn);
    await userEvent.click(
      screen.getAllByRole("button", { name: /usar este template/i })[0],
    );

    expect(await screen.findByText(/falha no servidor/i)).toBeInTheDocument();
    expect(screen.queryByText("Editor aberto")).not.toBeInTheDocument();
  });

  it("deslogado: segue para /signup sem aplicar preset", async () => {
    renderSection(loggedOut);

    const links = screen.getAllByRole("link", {
      name: /usar este template/i,
    });
    expect(links).toHaveLength(4);
    for (const link of links) {
      expect(link).toHaveAttribute("href", "/signup");
    }

    await userEvent.click(links[0]);
    expect(await screen.findByText("Cadastro aberto")).toBeInTheDocument();
    expect(applyTemplatePreset).not.toHaveBeenCalled();
  });
});
