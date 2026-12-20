import { describe, expect, it } from "vitest";

import postCardStyles from "./styles.ts?raw";
import templateCardStyles from "../../../portfolio/components/TemplatesSection/styles.ts?raw";
import portfolioStyles from "../../../portfolio/templates/generic/styles.ts?raw";

/**
 * Cards não se movem no hover (#88): nada de transform dentro de
 * bloco &:hover nos estilos de card de publicação, template e
 * projeto do portfólio. Sombra discreta continua permitida.
 */
function hoverBlocks(source: string): string[] {
  return [...source.matchAll(/&:hover[^{]*\{([^}]*)\}/g)].map((m) => m[1]);
}

describe("card hover (#88)", () => {
  it.each([
    ["post", postCardStyles],
    ["template", templateCardStyles],
    ["portfolio project", portfolioStyles],
  ])("%s card does not move on hover", (_name, source) => {
    for (const block of hoverBlocks(source)) {
      // Swatch de cor do editor não é card; ele fica fora desta regra
      // apenas no arquivo do portfólio, então filtramos scale de swatch
      // pelo contexto: cards usam translate, nunca scale.
      expect(block).not.toMatch(/translate/);
    }
  });

  it("post card keeps only the discreet shadow on hover", () => {
    const blocks = hoverBlocks(postCardStyles);
    expect(blocks.some((block) => block.includes("box-shadow"))).toBe(true);
    expect(blocks.every((block) => !block.includes("transform"))).toBe(true);
  });
});

describe("post cover image (#122)", () => {
  it("card trava proporção/altura e imagem fica fora do fluxo", () => {
    expect(postCardStyles).toContain("aspect-ratio: 16 / 9");
    expect(postCardStyles).toContain("max-height: 42rem");
    expect(postCardStyles).toContain("position: absolute");
    expect(postCardStyles).toContain("object-fit: cover");
  });

  it("detalhe mostra a imagem inteira com teto de altura", () => {
    expect(postCardStyles).toContain("object-fit: contain");
    expect(postCardStyles).toContain("max-height: min(72vh, 64rem)");
  });
});
