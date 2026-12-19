import { describe, expect, it } from "vitest";

import {
  isHttpUrl,
  safeHttpUrl,
  validatePortfolioFields,
} from "./validation";

describe("validatePortfolioFields (#53/#57)", () => {
  it("aceita campos validos e foto vazia", () => {
    expect(
      validatePortfolioFields({
        displayName: "Maria",
        headline: "Dev front-end",
        bio: "Bio curta.",
        photoUrl: null,
      }),
    ).toEqual({});
    expect(
      validatePortfolioFields({
        displayName: "Maria",
        headline: null,
        bio: null,
        photoUrl: "https://exemplo.com/foto.png",
      }),
    ).toEqual({});
  });

  it("exige nome exibido e rejeita esquemas perigosos na foto", () => {
    const errors = validatePortfolioFields({
      displayName: "  ",
      headline: null,
      bio: null,
      photoUrl: "javascript:alert(1)",
    });
    expect(errors.displayName).toMatch(/nome exibido/i);
    expect(errors.photoUrl).toMatch(/http/i);
  });

  it("aplica limites de headline (120) e bio (500)", () => {
    const errors = validatePortfolioFields({
      displayName: "Maria",
      headline: "a".repeat(121),
      bio: "b".repeat(501),
      photoUrl: "",
    });
    expect(errors.headline).toMatch(/120/);
    expect(errors.bio).toMatch(/500/);
  });
});

describe("isHttpUrl / safeHttpUrl", () => {
  it("so aceita http/https absolutos com host", () => {
    expect(isHttpUrl("https://exemplo.com/x")).toBe(true);
    expect(isHttpUrl("http://exemplo.com")).toBe(true);
    expect(isHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isHttpUrl("data:image/png;base64,abc")).toBe(false);
    expect(isHttpUrl("//exemplo.com/x")).toBe(false);
    expect(isHttpUrl("/foto.png")).toBe(false);
    expect(isHttpUrl("")).toBe(false);
    expect(isHttpUrl(null)).toBe(false);
    expect(safeHttpUrl(" https://exemplo.com/x ")).toBe(
      "https://exemplo.com/x",
    );
    expect(safeHttpUrl("javascript:alert(1)")).toBeNull();
  });
});
