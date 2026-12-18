import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuthContext, type AuthContextValue } from "../../../contexts/auth";
import { ToastProvider } from "../../../contexts/toast";
import { resendConfirmationEmail } from "../../../service/auth.service";
import { getCategories } from "../../../service/category.service";
import { createPost } from "../../../service/post.service";
import { renderWithProviders } from "../../../test/render";
import { PostModal } from ".";

vi.mock("../../../service/category.service", () => ({
  getCategories: vi.fn(),
}));

vi.mock("../../../service/auth.service", () => ({
  resendConfirmationEmail: vi.fn(),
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

function apiError(status: number, message: string) {
  return { isAxiosError: true, response: { status, data: { message } } };
}

describe("PostModal - e-mail nao confirmado (#50)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCategories).mockResolvedValue([] as never);
    vi.mocked(resendConfirmationEmail).mockResolvedValue({
      status: 200,
    } as never);
  });

  it("403 de confirmacao pendente nao desloga e oferece reenvio", async () => {
    vi.mocked(createPost).mockRejectedValue(
      apiError(
        403,
        "Você precisa confirmar seu e-mail para fazer postagens.",
      ),
    );

    renderModal();

    await userEvent.type(
      screen.getByLabelText(/conteúdo da publicação/i),
      "Meu primeiro post",
    );
    await userEvent.click(screen.getByRole("button", { name: "Publicar" }));

    expect(
      await screen.findByText(/precisa confirmar seu e-mail/i),
    ).toBeInTheDocument();
    expect(authValue.logout).not.toHaveBeenCalled();

    await userEvent.click(
      screen.getByRole("button", {
        name: "Reenviar e-mail de confirmação",
      }),
    );

    expect(resendConfirmationEmail).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByText(/reenviado\. confira sua caixa de entrada/i),
    ).toBeInTheDocument();
    expect(authValue.logout).not.toHaveBeenCalled();
  });

  it("falha no reenvio mostra toast de erro e mantem a sessao", async () => {
    vi.mocked(createPost).mockRejectedValue(
      apiError(403, "Confirme seu e-mail para publicar."),
    );
    vi.mocked(resendConfirmationEmail).mockRejectedValue(
      apiError(429, "Aguarde antes de pedir outro e-mail."),
    );

    renderModal();

    await userEvent.type(
      screen.getByLabelText(/conteúdo da publicação/i),
      "Post",
    );
    await userEvent.click(screen.getByRole("button", { name: "Publicar" }));
    await userEvent.click(
      await screen.findByRole("button", {
        name: "Reenviar e-mail de confirmação",
      }),
    );

    expect(
      await screen.findByText(/aguarde antes de pedir outro e-mail/i),
    ).toBeInTheDocument();
    expect(authValue.logout).not.toHaveBeenCalled();
    // Pode tentar de novo.
    expect(
      screen.getByRole("button", { name: "Reenviar e-mail de confirmação" }),
    ).toBeEnabled();
  });

  it("403 generico nao desloga; 401 desloga", async () => {
    vi.mocked(createPost).mockRejectedValueOnce(
      apiError(403, "Sem permissão para esta ação."),
    );

    renderModal();

    await userEvent.type(
      screen.getByLabelText(/conteúdo da publicação/i),
      "Post",
    );
    await userEvent.click(screen.getByRole("button", { name: "Publicar" }));

    expect(
      await screen.findByText(/sem permissão para esta ação/i),
    ).toBeInTheDocument();
    expect(authValue.logout).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("button", {
        name: "Reenviar e-mail de confirmação",
      }),
    ).not.toBeInTheDocument();

    vi.mocked(createPost).mockRejectedValueOnce(
      apiError(401, "Sessão expirada."),
    );
    await userEvent.click(screen.getByRole("button", { name: "Publicar" }));

    expect(
      await screen.findByText(/desconectado por motivos de segurança/i),
    ).toBeInTheDocument();
    expect(authValue.logout).toHaveBeenCalledTimes(1);
  });
});
