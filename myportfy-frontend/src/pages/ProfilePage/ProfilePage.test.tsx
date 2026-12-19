import { configure, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.setConfig({ testTimeout: 20000 });
configure({ asyncUtilTimeout: 10000 });
import { AuthContext, type AuthContextValue } from "../../contexts/auth";
import { ToastProvider } from "../../shared/ui/toast";
import { resendConfirmationEmail } from "../../service/auth.service";
import { getCurrentUser, updateCurrentUser } from "../../service/user.service";
import { renderWithProviders } from "../../test/render";
import type { User } from "../../types/user";
import { ProfilePage } from ".";

vi.mock("../../service/user.service", () => ({
  getCurrentUser: vi.fn(),
  updateCurrentUser: vi.fn(),
  changePassword: vi.fn(),
}));
vi.mock("../../service/auth.service", () => ({
  resendConfirmationEmail: vi.fn(),
}));

const getCurrentUserMock = vi.mocked(getCurrentUser);
const updateCurrentUserMock = vi.mocked(updateCurrentUser);
const resendMock = vi.mocked(resendConfirmationEmail);

const me: User = {
  id: 1,
  username: "joao",
  fullName: "João Pedro",
  email: "joao@example.com",
  birthDate: "1998-05-10",
  emailConfirmed: false,
};

function renderProfile() {
  const value: AuthContextValue = {
    user: me,
    authenticated: true,
    loading: false,
    login: vi.fn(async () => undefined),
    logout: vi.fn(async () => undefined),
    setUser: vi.fn(),
  };
  return renderWithProviders(
    <ToastProvider>
      <AuthContext.Provider value={value}>
        <ProfilePage />
      </AuthContext.Provider>
    </ToastProvider>,
    "/profile",
  );
}

describe("ProfilePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getCurrentUserMock.mockResolvedValue(me);
  });

  it("carrega GET /users/me, mostra username/e-mail e status de confirmação", async () => {
    renderProfile();

    expect(await screen.findByRole("heading", { name: "Perfil" })).toBeInTheDocument();
    expect(await screen.findByDisplayValue("João Pedro")).toBeInTheDocument();
    expect(screen.getByText("joao@example.com")).toBeInTheDocument();
    expect(screen.getByText(/e-mail não confirmado/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/data de nascimento/i)).toHaveValue("1998-05-10");
  });

  it("salva nome completo via PUT /users/me com feedback", async () => {
    updateCurrentUserMock.mockResolvedValue({ ...me, fullName: "João Pedro Silva" });
    renderProfile();

    const name = await screen.findByDisplayValue("João Pedro");
    await userEvent.clear(name);
    await userEvent.type(name, "João Pedro Silva");
    await userEvent.click(screen.getByRole("button", { name: /salvar alterações/i }));

    expect(updateCurrentUserMock).toHaveBeenCalledWith(
      expect.objectContaining({ fullName: "João Pedro Silva", birthDate: "1998-05-10" }),
    );
    expect(
      await screen.findByText(/perfil atualizado com sucesso/i),
    ).toBeInTheDocument();
  });

  it("reenvia o e-mail de confirmação", async () => {
    resendMock.mockResolvedValue({ status: 200 } as never);
    renderProfile();

    await userEvent.click(
      await screen.findByRole("button", { name: /reenviar e-mail de confirmação/i }),
    );

    expect(resendMock).toHaveBeenCalled();
    expect(
      await screen.findByText(/novo e-mail de confirmação/i),
    ).toBeInTheDocument();
  });

  it("mostra erro de carregamento com opção de tentar de novo", async () => {
    getCurrentUserMock.mockRejectedValueOnce(new Error("offline"));
    renderProfile();

    expect(
      await screen.findByText(/não foi possível carregar seu perfil/i),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /tentar novamente/i }));
    expect(await screen.findByDisplayValue("João Pedro")).toBeInTheDocument();
  });
});
