import { beforeEach, describe, expect, it } from "vitest";

import { usePortfolioDraftStore } from "./store";
import type { Portfolio } from "./types";

const draft = { username: "maria", displayName: "Maria" } as Portfolio;

describe("rascunho do editor", () => {
  beforeEach(() => {
    localStorage.clear();
    usePortfolioDraftStore.getState().clearDraft();
  });

  it("persiste o rascunho com o dono e limpa ao salvar", () => {
    usePortfolioDraftStore.getState().setDraft("maria", draft, true);

    const state = usePortfolioDraftStore.getState();
    expect(state.owner).toBe("maria");
    expect(state.dirty).toBe(true);
    expect(localStorage.getItem("my-portfy:_portfolio-draft")).toContain(
      "maria",
    );

    state.clearDraft();
    expect(usePortfolioDraftStore.getState().draft).toBeNull();
    expect(usePortfolioDraftStore.getState().dirty).toBe(false);
  });
});
