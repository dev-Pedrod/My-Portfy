import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "../../test/render";
import { Loading } from ".";

describe("Loading", () => {
  it("é simples: spinner e texto, sem card/logo/skeleton", () => {
    const { container } = renderWithProviders(<Loading />);
    expect(screen.getByRole("status")).toHaveAttribute(
      "aria-label",
      "Carregando...",
    );
    expect(screen.getByText("Carregando...")).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
  });
});
