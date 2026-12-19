import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "../../test/render";
import { ToastProvider, useToast } from "./toast";

const Trigger = () => {
  const { showToast, dismissToast } = useToast();
  return (
    <>
      <button
        type="button"
        onClick={() => showToast("Salvo com sucesso!", true)}
      >
        salvar
      </button>
      <button
        type="button"
        onClick={() => showToast("Algo deu errado.", false)}
      >
        falhar
      </button>
      <button type="button" onClick={dismissToast}>
        fechar tudo
      </button>
    </>
  );
};

describe("ToastProvider (Sonner)", () => {
  it("exibe sucesso no canto inferior direito, sem localStorage", async () => {
    const { container } = renderWithProviders(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );

    await userEvent.click(screen.getByRole("button", { name: "salvar" }));

    expect(await screen.findByText("Salvo com sucesso!")).toBeInTheDocument();
    const toaster = container.querySelector("[data-sonner-toaster]");
    expect(toaster).toHaveAttribute("data-y-position", "bottom");
    expect(toaster).toHaveAttribute("data-x-position", "right");
    expect(localStorage.getItem("Message")).toBeNull();
    expect(localStorage.getItem("isSuccess")).toBeNull();
  });

  it("exibe erro e dispensa pelo dismissToast", async () => {
    renderWithProviders(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );

    await userEvent.click(screen.getByRole("button", { name: "falhar" }));
    expect(await screen.findByText("Algo deu errado.")).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("button", { name: "fechar tudo" }),
    );
    await waitFor(() =>
      expect(screen.queryByText("Algo deu errado.")).not.toBeInTheDocument(),
    );
  });
});
