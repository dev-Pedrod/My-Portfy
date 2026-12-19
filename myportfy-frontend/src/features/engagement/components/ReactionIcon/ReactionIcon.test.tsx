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
    expect(REACTION_OPTIONS.map((o) => o.label)).toEqual([
      "Impulsionar",
      "Curtir",
      "Aplaudir",
      "Ideia",
    ]);
  });
});
