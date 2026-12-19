import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "../../../test/render";
import { Loading } from ".";

describe("Loading", () => {
  it("é o original da master: logo e barra animada, sem card/skeleton", () => {
    const { container } = renderWithProviders(<Loading />);
    expect(screen.getByRole("status")).toHaveAttribute(
      "aria-label",
      "Carregando...",
    );
    expect(screen.queryByText("Carregando...")).not.toBeInTheDocument();
    expect(container.querySelector("img")).not.toBeNull();
  });
});
