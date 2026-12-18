import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "../../test/render";
import { Message } from ".";

describe("SystemMessage", () => {
  it("mostra sucesso como status acessível", () => {
    renderWithProviders(<Message isSuccess text="Publicação bem-sucedida!" />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Publicação bem-sucedida!",
    );
  });

  it("mostra erro como alerta e permite fechar", async () => {
    const onClose = vi.fn();
    renderWithProviders(
      <Message isSuccess={false} text="Algo deu errado" onClose={onClose} />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Algo deu errado");
    await userEvent.click(
      screen.getByRole("button", { name: /fechar mensagem/i }),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("não renderiza sem texto", () => {
    renderWithProviders(<Message isSuccess text="" />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
