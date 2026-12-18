import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "../test/render";
import { ToastProvider, useToast } from "./toast";

const Trigger = () => {
  const { showToast } = useToast();
  return (
    <button type="button" onClick={() => showToast("Salvo com sucesso!", true)}>
      salvar
    </button>
  );
};

describe("ToastProvider", () => {
  it("exibe a mensagem via contexto, sem localStorage", async () => {
    renderWithProviders(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );

    await userEvent.click(screen.getByRole("button", { name: "salvar" }));

    expect(screen.getByRole("status")).toHaveTextContent("Salvo com sucesso!");
    expect(localStorage.getItem("Message")).toBeNull();
    expect(localStorage.getItem("isSuccess")).toBeNull();
  });
});
