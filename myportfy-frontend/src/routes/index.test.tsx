import { configure, render, screen } from "@testing-library/react";
import { ThemeProvider } from "styled-components";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.setConfig({ testTimeout: 20000 });
configure({ asyncUtilTimeout: 10000 });
import { theme } from "../shared/ui/styles/theme";
import { getCurrentUser } from "../features/profile/api/user";
import { MyRoutes } from ".";

vi.mock("../features/feed/api/posts", () => ({
  getAllPosts: vi.fn(async () => ({ content: [], nextCursor: null })),
  getPostById: vi.fn(),
  deletePost: vi.fn(),
  deletePostImage: vi.fn(),
  uploadPostImage: vi.fn(),
  createPost: vi.fn(),
  updatePost: vi.fn(),
}));

vi.mock("../features/profile/api/user", () => ({
  getCurrentUser: vi.fn(),
  updateCurrentUser: vi.fn(),
  changePassword: vi.fn(),
  getUserById: vi.fn(),
  createUser: vi.fn(),
  resetPassword: vi.fn(),
}));

const getCurrentUserMock = vi.mocked(getCurrentUser);

function renderAt(path: string) {
  window.history.pushState({}, "", path);
  return render(
    <ThemeProvider theme={theme}>
      <MyRoutes />
    </ThemeProvider>,
  );
}

function storeUser() {
  localStorage.setItem(
    "my-portfy:_current",
    JSON.stringify({
      username: "joao",
      fullName: "João Pedro",
      email: "joao@example.com",
    }),
  );
}

describe("rotas da conta e guarda da comunidade", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    getCurrentUserMock.mockResolvedValue({
      username: "joao",
      fullName: "João Pedro",
      email: "joao@example.com",
      emailConfirmed: true,
    });
  });

  it("/feed deslogado abre o feed público sem ir ao login", async () => {
    renderAt("/feed");
    expect(
      await screen.findByText("Comunidade MyPortfy"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Entrar para interagir" }),
    ).toHaveAttribute("href", "/signin");
    expect(
      screen.queryByText("Faça login para acessar a comunidade."),
    ).not.toBeInTheDocument();
  });

  it("/profile logado abre a página de Perfil, não o portfólio público", async () => {
    storeUser();
    renderAt("/profile");
    expect(
      await screen.findByRole("heading", { level: 1, name: "Perfil" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/portfólio não encontrado/i)).not.toBeInTheDocument();
  });

  it("/settings logado abre Configurações, não o portfólio público", async () => {
    storeUser();
    renderAt("/settings");
    expect(
      await screen.findByRole("heading", { level: 1, name: "Configurações" }),
    ).toBeInTheDocument();
  });

  it("/profile deslogado vai ao login com aviso", async () => {
    renderAt("/profile");
    expect(
      await screen.findByText("Faça login para continuar."),
    ).toBeInTheDocument();
  });
});
