import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuthContext, type AuthContextValue } from "../../contexts/auth";
import { ToastProvider } from "../../shared/ui/toast";
import { getAllPosts } from "../../service/post.service";
import { renderWithProviders } from "../../test/render";
import type { Post } from "../../types/post";
import { FeedPage } from ".";

vi.mock("../../service/post.service", () => ({
  getAllPosts: vi.fn(),
  deletePost: vi.fn(),
}));

// Navbar/Sidebar/PostInput fora do escopo: dublês mínimos com a mesma
// interface (campo de busca controlado pelo FeedPage).
vi.mock("../../components/Navbar", () => ({
  Navbar: ({
    search,
    onSearchChange,
  }: {
    search?: string;
    onSearchChange?: (value: string) => void;
  }) => (
    <input
      type="search"
      aria-label="Buscar publicações"
      value={search ?? ""}
      onChange={(event) => onSearchChange?.(event.target.value)}
    />
  ),
}));

vi.mock("../../components/Sides/Sidebar", () => ({
  Sidebar: () => null,
}));

vi.mock("../../components/Post/PostInput", () => ({
  PostInputComponent: () => null,
}));

const authValue: AuthContextValue = {
  user: { id: 1, username: "maria" } as AuthContextValue["user"],
  authenticated: true,
  loading: false,
  login: vi.fn(async () => undefined),
  logout: vi.fn(async () => undefined),
  setUser: vi.fn(),
};

const posts: Post[] = [
  {
    id: 1,
    title: "Meu projeto em React",
    content: "Lancei um projeto novo com React e TypeScript.",
    description: "",
    author: { id: 2, username: "joao", fullName: "João" } as Post["author"],
    categories: [],
  },
  {
    id: 2,
    title: "Projeto em Vue",
    content: "Outro projeto, agora com Vue.",
    description: "",
    author: { id: 3, username: "ana", fullName: "Ana" } as Post["author"],
    categories: [],
  },
  {
    id: 3,
    title: "Feedback do meu React",
    content: "Quero feedback sobre este layout em React.",
    description: "",
    author: { id: 4, username: "bia", fullName: "Bia" } as Post["author"],
    categories: [],
  },
];

function renderFeed() {
  return renderWithProviders(
    <AuthContext.Provider value={authValue}>
      <ToastProvider>
        <FeedPage />
      </ToastProvider>
    </AuthContext.Provider>,
    "/feed",
  );
}

describe("FeedPage - busca e categoria (#56)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getAllPosts).mockResolvedValue({
      content: posts,
    } as never);
  });

  it("buscar preserva o chip ativo e combina busca + categoria", async () => {
    renderFeed();

    expect(await screen.findByText("Meu projeto em React")).toBeInTheDocument();

    const projectsChip = screen.getByRole("button", { name: "Projetos" });
    await userEvent.click(projectsChip);
    expect(projectsChip).toHaveAttribute("aria-pressed", "true");
    // Chip Projetos: some o post de feedback.
    expect(
      screen.queryByText("Feedback do meu React"),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Projeto em Vue")).toBeInTheDocument();

    await userEvent.type(
      screen.getByLabelText(/buscar publicações/i),
      "React",
    );

    // O chip continua ativo (não volta para "Todos")...
    expect(projectsChip).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Todos" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    // ...e a lista combina os dois filtros.
    expect(screen.getByText("Meu projeto em React")).toBeInTheDocument();
    expect(screen.queryByText("Projeto em Vue")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Feedback do meu React"),
    ).not.toBeInTheDocument();

    // A busca também vai para a API (com debounce).
    await waitFor(() =>
      expect(getAllPosts).toHaveBeenCalledWith({ search: "React" }),
    );
  });

  it("layout em 3 colunas: perfil, posts e criadores sugeridos", async () => {
    renderFeed();
    expect(await screen.findByText("Meu projeto em React")).toBeInTheDocument();
    expect(screen.getByLabelText("Seu perfil")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Meu portfólio" })).toHaveAttribute(
      "href",
      "/maria",
    );
    expect(
      screen.getByRole("link", { name: "Editar portfólio" }),
    ).toHaveAttribute("href", "/editor");
    expect(screen.getByText("Criadores para conhecer")).toBeInTheDocument();
    // Sem cabeçalho da página: nada de título/subtítulo/botão da faixa.
    expect(
      screen.queryByRole("heading", { name: "Comunidade" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Compartilhe seu trabalho/)).not.toBeInTheDocument();
    expect(screen.getAllByText("@joao").length).toBeGreaterThan(1);
    expect(screen.getAllByText("Ver portfólio").length).toBeGreaterThan(0);
  });

  it("403 ao carregar o feed nao desloga (#50)", async () => {
    vi.mocked(getAllPosts).mockRejectedValue({
      isAxiosError: true,
      response: { status: 403, data: { message: "Sem permissão." } },
    });

    renderFeed();

    expect(
      await screen.findByText(/não foi possível carregar o feed/i),
    ).toBeInTheDocument();
    expect(authValue.logout).not.toHaveBeenCalled();
  });
});
