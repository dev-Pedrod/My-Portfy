import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuthContext, type AuthContextValue } from "../../../contexts/auth";
import { ToastProvider } from "../../../contexts/toast";
import { getComments } from "../../../service/interaction.service";
import { renderWithProviders } from "../../../test/render";
import { PostComments } from ".";

vi.mock("../../../service/interaction.service", () => ({
  getComments: vi.fn(async () => ({ items: [], nextCursor: null })),
  getReplies: vi.fn(),
  createComment: vi.fn(),
  updateComment: vi.fn(),
  deleteComment: vi.fn(),
  reactToComment: vi.fn(),
  unreactToComment: vi.fn(),
  uploadCommentImage: vi.fn(),
}));

function auth(): AuthContextValue {
  return {
    user: { id: 1, username: "joao", fullName: "João" } as AuthContextValue["user"],
    authenticated: true,
    loading: false,
    login: vi.fn(async () => undefined),
    logout: vi.fn(async () => undefined),
    setUser: vi.fn(),
  };
}

describe("PostComments attachment", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getComments).mockResolvedValue({ items: [], nextCursor: null });
    URL.createObjectURL = vi.fn(() => "blob:preview");
    URL.revokeObjectURL = vi.fn();
  });

  it("mostra preview do anexo e permite remover antes de comentar", async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <AuthContext.Provider value={auth()}>
        <ToastProvider>
          <PostComments postId={3} />
        </ToastProvider>
      </AuthContext.Provider>,
    );
    await waitFor(() =>
      expect(screen.getByText(/Nenhum comentário ainda/)).toBeInTheDocument(),
    );

    const input = screen.getByLabelText("Anexar imagem ou GIF ao comentário");
    const file = new File([new Uint8Array(10)], "foto-grande.jpg", {
      type: "image/jpeg",
    });
    await user.upload(input, file);

    expect(
      screen.getByAltText("Pré-visualização do anexo"),
    ).toBeInTheDocument();
    expect(screen.getByText("foto-grande.jpg")).toBeInTheDocument();
    // Só imagem já habilita comentar.
    expect(screen.getByRole("button", { name: "Comentar" })).toBeEnabled();

    await user.click(
      screen.getByRole("button", { name: "Remover imagem anexada" }),
    );

    expect(
      screen.queryByAltText("Pré-visualização do anexo"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("foto-grande.jpg")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Comentar" })).toBeDisabled();
  });
});
