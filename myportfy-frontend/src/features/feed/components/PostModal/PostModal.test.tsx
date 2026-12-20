import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { type AuthState } from "../../../auth/store";
import { ToastProvider } from "../../../../shared/ui/toast";
import { resendConfirmationEmail } from "../../../auth/api/auth";
import { getCategories } from "../../api/categories";
import { createPost, updatePost, uploadPostImage } from "../../api/posts";
import { renderWithProviders, seedAuth } from "../../../../test/render";
import { PostModal } from ".";

vi.mock("../../api/categories", () => ({
  getCategories: vi.fn(),
}));

vi.mock("../../../auth/api/auth", () => ({
  resendConfirmationEmail: vi.fn(),
}));

vi.mock("../../api/posts", () => ({
  createPost: vi.fn(),
  updatePost: vi.fn(),
  deletePostImage: vi.fn(),
  uploadPostImage: vi.fn(),
}));

const authValue: AuthState = {
  user: { username: "bot-alfa" } as AuthState["user"],
  authenticated: true,
  loading: false,
  login: vi.fn(async () => undefined),
  logout: vi.fn(async () => undefined),
  setUser: vi.fn(),
    restore: vi.fn(),
};

function renderModal(toggle = vi.fn()) {
  return renderWithProviders(
    <>{seedAuth(authValue)}
      <ToastProvider>
        <PostModal toggle={toggle} />
      </ToastProvider>
    </>,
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
      expect.objectContaining({ content: "rich:v1:Post de teste", categoriesId: [2] }),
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
      expect.objectContaining({ content: "rich:v1:Sem categoria", categoriesId: [] }),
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

  it("403 generico nao desloga; 401 fica com o cliente HTTP", async () => {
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

    // 401 é tratado pelo cliente HTTP (encerra a sessão e volta ao
    // login); o modal não desloga por conta própria nem mostra o
    // erro de permissão de novo.
    expect(authValue.logout).not.toHaveBeenCalled();
  });
});

describe("PostModal - imagem", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCategories).mockResolvedValue([
      { id: 2, name: "Tecnologia" },
    ] as never);
  });

  async function fillAndAttachImage(container: HTMLElement) {
    await screen.findByRole("button", { name: "Tecnologia" });
    await userEvent.type(
      screen.getByLabelText(/conteúdo da publicação/i),
      "Post com imagem",
    );
    const input = document.body.querySelector<HTMLInputElement>('input[type="file"]'); // modal em portal
    expect(input).not.toBeNull();
    await userEvent.upload(
      input!,
      new File(["png"], "post.png", { type: "image/png" }),
    );
  }

  it("usa o id do Location quando o corpo vem vazio (nunca upload-image/0)", async () => {
    vi.mocked(createPost).mockResolvedValue({
      status: 201,
      data: "",
      headers: { location: "https://api.example.com/posts/42" },
    } as never);
    vi.mocked(uploadPostImage).mockResolvedValue({ status: 201 } as never);

    const { container } = renderModal();
    await fillAndAttachImage(container);
    await userEvent.click(screen.getByRole("button", { name: "Publicar" }));

    expect(uploadPostImage).toHaveBeenCalledWith(42, expect.any(File));
    expect(
      await screen.findByText(/publicação bem-sucedida/i),
    ).toBeInTheDocument();
  });

  it("falha no upload avisa que o post foi criado sem imagem e fecha", async () => {
    const toggle = vi.fn();
    vi.mocked(createPost).mockResolvedValue({ status: 201, data: 7 } as never);
    vi.mocked(uploadPostImage).mockRejectedValue({
      isAxiosError: true,
      response: {
        status: 400,
        data: {
          code: "IMAGE_STORAGE_NOT_CONFIGURED",
          message: "Upload de imagens não está configurado no servidor.",
        },
      },
    });

    const { container } = renderModal(toggle);
    await fillAndAttachImage(container);
    await userEvent.click(screen.getByRole("button", { name: "Publicar" }));

    expect(uploadPostImage).toHaveBeenCalledWith(7, expect.any(File));
    expect(
      await screen.findByText(/publicação criada, mas não foi possível enviar a imagem/i),
    ).toBeInTheDocument();
    expect(toggle).toHaveBeenCalled();
  });
});

describe("PostModal - edição (portal)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCategories).mockResolvedValue([
      { id: 1, name: "Geral" },
      { id: 2, name: "Tecnologia" },
    ] as never);
    vi.mocked(updatePost).mockResolvedValue({ status: 200 } as never);
  });

  it("edita de verdade e renderiza em portal no body, fora do card", async () => {
    const toggle = vi.fn();
    const { container } = renderWithProviders(
      <>{seedAuth(authValue)}
        <ToastProvider>
          <div style={{ overflow: "hidden", transform: "translateY(-3px)" }}>
            <PostModal
              toggle={toggle}
              isUpdate
              postProps={
                {
                  id: 7,
                  title: "Título antigo",
                  description: "Descrição",
                  content: "Conteúdo antigo",
                  categories: [{ id: 2, name: "Tecnologia" }],
                } as never
              }
            />
          </div>
        </ToastProvider>
      </>,
      "/feed",
    );

    const dialog = await screen.findByRole("dialog");
    // Portal: o modal não fica dentro do container clipado do card.
    expect(container.contains(dialog)).toBe(false);
    expect(document.body.contains(dialog)).toBe(true);
    expect(screen.getByText("Editar publicação")).toBeInTheDocument();
    expect(
      await screen.findByRole("button", { name: "Tecnologia" }),
    ).toHaveAttribute("aria-pressed", "true");

    const content = screen.getByLabelText(/conteúdo da publicação/i);
    await userEvent.clear(content);
    await userEvent.type(content, "Conteúdo editado");
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(updatePost).toHaveBeenCalledWith(
      7,
      expect.objectContaining({
        content: expect.stringContaining("Conteúdo editado"),
        categoriesId: [2],
      }),
    );
    expect(toggle).toHaveBeenCalled();
  });
});
