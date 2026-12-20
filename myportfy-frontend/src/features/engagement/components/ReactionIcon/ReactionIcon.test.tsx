import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { REACTION_OPTIONS } from "../../types";
import { ReactionIcon } from "./index";

describe("ReactionIcon", () => {
  it("renderiza ícone svg para cada tipo, sem emoji", () => {
    for (const option of REACTION_OPTIONS) {
      const { container } = render(<ReactionIcon type={option.type} />);
      expect(container.querySelector("svg")).not.toBeNull();
      expect(container.textContent).toBe("");
    }
    // Curtir (coração) é a reação padrão e vem primeiro.
    expect(REACTION_OPTIONS.map((o) => o.label)).toEqual([
      "Curtir",
      "Impulsionar",
      "Aplaudir",
      "Ideia",
    ]);
  });

  it("impulsionar é raio amarelo", () => {
    const { container } = render(<ReactionIcon type="LIGHTNING" />);
    expect(container.querySelector("svg")?.getAttribute("color")).toBe(
      "#EAB308",
    );
  });
});
