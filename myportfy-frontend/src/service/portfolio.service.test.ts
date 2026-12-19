import { beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "../shared/api/client";
import type { Portfolio } from "../types/template";
import { applyTemplatePreset } from "./portfolio.service";

vi.mock("../shared/api/client", () => ({
  api: { get: vi.fn(), put: vi.fn() },
}));

const current: Portfolio = {
  id: 1,
  username: "maria",
  displayName: "Maria Silva",
  headline: "Crio sites criativos.",
  bio: "Bio da Maria.",
  photoUrl: "https://exemplo.com/foto.png",
  accentColor: "#5CEBAE",
  headingFont: "Montserrat",
  bodyFont: "Open Sans",
  sections: [
    {
      id: 1,
      type: "PROJECTS",
      title: "Projetos",
      text: null,
      visible: true,
      sortOrder: 0,
      items: [
        {
          title: "Projeto X",
          subtitle: null,
          description: "Descrição X",
          imageUrl: null,
          linkUrl: "https://exemplo.com/x",
          sortOrder: 0,
        },
      ],
    },
  ],
};

describe("applyTemplatePreset (#59)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.get).mockResolvedValue({ data: current } as never);
    vi.mocked(api.put).mockImplementation(
      async (_url: string, data: unknown) => ({ data }) as never,
    );
  });

  it("busca /templates/me e salva so cor/fontes, preservando o conteudo", async () => {
    const preset = {
      accentColor: "#FF8A7A",
      headingFont: "Open Sans",
      bodyFont: "Montserrat",
    };

    const saved = await applyTemplatePreset(preset);

    expect(api.get).toHaveBeenCalledWith("/templates/me");
    expect(api.put).toHaveBeenCalledWith("/templates/me", {
      ...current,
      ...preset,
    });
    expect(saved.displayName).toBe("Maria Silva");
    expect(saved.sections).toEqual(current.sections);
    expect(saved.accentColor).toBe("#FF8A7A");
  });
});
