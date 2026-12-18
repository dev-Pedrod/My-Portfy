import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ToastProvider } from "../../../contexts/toast";
import {
  getMyPortfolio,
  getPortfolioByUsername,
  saveMyPortfolio,
} from "../../../service/portfolio.service";
import type { Portfolio } from "../../../types/template";
import { renderWithProviders } from "../../../test/render";
import { GenericTemplate } from ".";

vi.mock("../../../service/portfolio.service", () => ({
  getMyPortfolio: vi.fn(),
  getPortfolioByUsername: vi.fn(),
  saveMyPortfolio: vi.fn(),
}));

const mockedGetMine = vi.mocked(getMyPortfolio);
const mockedGetByUsername = vi.mocked(getPortfolioByUsername);
const mockedSave = vi.mocked(saveMyPortfolio);

const portfolio: Portfolio = {
  id: 1,
  username: "maria",
  displayName: "Maria Silva",
  headline: "Olá, eu sou a Maria — crio sites criativos.",
  bio: "Bio da Maria.",
  photoUrl: null,
  accentColor: "#5CEBAE",
  headingFont: "Montserrat",
  bodyFont: "Open Sans",
  sections: [
    {
      id: 1,
      type: "HERO",
      title: "Início",
      text: "Oi!",
      visible: true,
      sortOrder: 0,
      items: [],
    },
    {
      id: 2,
      type: "PROJECTS",
      title: "Projetos em destaque",
      text: null,
      visible: true,
      sortOrder: 1,
      items: [
        {
          title: "Projeto X",
          subtitle: null,
          description: "Descrição X",
          imageUrl: null,
          linkUrl: null,
          sortOrder: 0,
        },
      ],
    },
    {
      id: 3,
      type: "CUSTOM",
      title: "Seção oculta",
      text: "Não aparece",
      visible: false,
      sortOrder: 2,
      items: [],
    },
  ],
};

describe("GenericTemplate (editor)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedGetMine.mockResolvedValue(portfolio);
    mockedSave.mockImplementation(async (data) => data);
  });

  it("carrega o portfólio da API e salva alterações de verdade", async () => {
    renderWithProviders(
      <ToastProvider>
        <GenericTemplate editable />
      </ToastProvider>,
      "/editor",
    );

    expect(await screen.findByText("Maria Silva")).toBeInTheDocument();
    expect(screen.getByText("Projeto X")).toBeInTheDocument();
    // Oculta no canvas (só aparece na lista de seções do editor).
    expect(screen.queryByText("Não aparece")).not.toBeInTheDocument();
    expect(screen.getByText("Salvo")).toBeInTheDocument();

    const nameField = screen.getByDisplayValue("Maria Silva");
    fireEvent.change(nameField, { target: { value: "Maria Dev" } });
    expect(screen.getByText("Alterações pendentes")).toBeInTheDocument();

    await userEvent.click(
      screen.getAllByRole("button", { name: /^salvar$/i })[0],
    );

    await waitFor(() => expect(mockedSave).toHaveBeenCalledTimes(1));
    expect(mockedSave.mock.calls[0][0].displayName).toBe("Maria Dev");
    expect(await screen.findByText("Salvo")).toBeInTheDocument();
  });
});

describe("GenericTemplate (público)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renderiza o portfólio do username em modo leitura", async () => {
    mockedGetByUsername.mockResolvedValue(portfolio);

    renderWithProviders(
      <ToastProvider>
        <Routes>
          <Route path="/:username" element={<GenericTemplate />} />
        </Routes>
      </ToastProvider>,
      "/maria",
    );

    expect(await screen.findByText("Maria Silva")).toBeInTheDocument();
    expect(mockedGetByUsername).toHaveBeenCalledWith("maria");
    expect(
      screen.queryByRole("button", { name: /^salvar$/i }),
    ).not.toBeInTheDocument();
  });

  it("mostra 404 amigável para username inexistente", async () => {
    mockedGetByUsername.mockRejectedValue({ response: { status: 404 } });

    renderWithProviders(
      <ToastProvider>
        <Routes>
          <Route path="/:username" element={<GenericTemplate />} />
        </Routes>
      </ToastProvider>,
      "/ninguem",
    );

    expect(
      await screen.findByText(/portfólio não encontrado/i),
    ).toBeInTheDocument();
  });
});
