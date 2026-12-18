import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuthContext, type AuthContextValue } from "../../../contexts/auth";
import { ToastProvider } from "../../../contexts/toast";
import { getCategories } from "../../../service/category.service";
import { createPost } from "../../../service/post.service";
import { renderWithProviders } from "../../../test/render";
import { PostModal } from ".";

vi.mock("../../../service/category.service", () => ({
  getCategories: vi.fn(),
}));

vi.mock("../../../service/post.service", () => ({
  createPost: vi.fn(),
  updatePost: vi.fn(),
  deletePostImage: vi.fn(),
  uploadPostImage: vi.fn(),
}));

const authValue: AuthContextValue = {
  user: { username: "bot-alfa" } as AuthContextValue["user"],
  authenticated: true,
  loading: false,
  login: vi.fn(async () => undefined),
  logout: vi.fn(async () => undefined),
  setUser: vi.fn(),
};

function renderModal() {
  return renderWithProviders(
    <AuthContext.Provider value={authValue}>
      <ToastProvider>
        <PostModal toggle={vi.fn()} />
      </ToastProvider>
    </AuthContext.Provider>,
    "/feed",
  );
}

describe("PostModal - categoria", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createPost).mockResolvedValue({ status: 201, data: 1 } as never);
  });

  it("renderiza opcoes, pre-seleciona Geral e envia categoriesId escolhido", async () => {
    vi.mocked(getCategories).mockResolvedValue([
      { id: 1, name: "Geral" },
      { id: 2, name: "Tecnologia" },
    ] as never);

    renderModal();

    const geral = await screen.findByRole("button", { name: "Geral" });
    expect(geral).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(screen.getByRole("button", { name: "Tecnologia" }));
    await userEvent.type(
      screen.getByLabelText(/conteúdo da publicação/i),
      "Post de teste",
    );
    await userEvent.click(screen.getByRole("button", { name: "Publicar" }));

    expect(createPost).toHaveBeenCalledWith(
      expect.objectContaining({ content: "Post de teste", categoriesId: [2] }),
    );
  });

  it("publica mesmo sem categorias disponiveis", async () => {
    vi.mocked(getCategories).mockRejectedValue(new Error("offline"));

    renderModal();

    await userEvent.type(
      screen.getByLabelText(/conteúdo da publicação/i),
      "Sem categoria",
    );
    await userEvent.click(screen.getByRole("button", { name: "Publicar" }));

    expect(createPost).toHaveBeenCalledWith(
      expect.objectContaining({ content: "Sem categoria", categoriesId: [] }),
    );
  });
});
