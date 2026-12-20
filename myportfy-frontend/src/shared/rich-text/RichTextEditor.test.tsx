import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import RichTextEditor from "./RichTextEditor";

function typeInEditor(editor: HTMLElement, text: string) {
  editor.innerHTML = `<p>${text}</p>`;
  const node = editor.querySelector("p")!.firstChild!;
  const selection = window.getSelection()!;
  const range = document.createRange();
  range.setStart(node, text.length);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
  fireEvent.input(editor);
}

describe("RichTextEditor autocomplete", () => {
  it("mostra sugestões ao digitar # e insere chip ao escolher", () => {
    const onChange = vi.fn();
    render(
      <RichTextEditor
        value=""
        onChange={onChange}
        ariaLabel="Conteúdo"
        tags={{
          categories: [
            { id: 1, name: "Geral" },
            { id: 2, name: "Tecnologia" },
          ],
        }}
      />,
    );
    const editor = screen.getByRole("textbox", { name: "Conteúdo" });
    typeInEditor(editor, "ola #Tec");

    const option = screen.getByRole("option", { name: /#Tecnologia/ });
    fireEvent.mouseDown(option);

    expect(editor.querySelector(".tag-chip")?.textContent).toBe("#Tecnologia");
    expect(onChange).toHaveBeenLastCalledWith(
      expect.stringContaining("#Tecnologia"),
    );
    // Chip é só visual: não vaza span para o valor salvo.
    expect(onChange.mock.calls.at(-1)?.[0]).not.toContain("tag-chip");
  });

  it("mostra sugestões ao digitar @ e insere menção destacada", async () => {
    const onChange = vi.fn();
    render(
      <RichTextEditor
        value=""
        onChange={onChange}
        ariaLabel="Conteúdo"
        tags={{
          categories: [],
          fetchUsers: async () => [
            {
              id: "user-1",
              label: "@dev-pedrod",
              sublabel: "João Pedro",
              insert: "@dev-pedrod ",
            },
          ],
        }}
      />,
    );
    const editor = screen.getByRole("textbox", { name: "Conteúdo" });
    typeInEditor(editor, "oi @dev");

    const option = await screen.findByRole("option", {
      name: /@dev-pedrod/,
    });
    fireEvent.keyDown(editor, { key: "Enter" });
    expect(option).toBeTruthy();
    expect(editor.querySelector(".tag-chip")?.textContent).toBe("@dev-pedrod");
  });

  it("destaca hashtag conhecida ao abrir texto salvo", () => {
    render(
      <RichTextEditor
        value="rich:v1:<p>#Tecnologia e @dev-pedrod</p>"
        onChange={() => {}}
        ariaLabel="Conteúdo"
        tags={{ categories: [{ id: 2, name: "Tecnologia" }] }}
      />,
    );
    const editor = screen.getByRole("textbox", { name: "Conteúdo" });
    const chips = [...editor.querySelectorAll(".tag-chip")].map(
      (chip) => chip.textContent,
    );
    expect(chips).toEqual(["#Tecnologia", "@dev-pedrod"]);
  });
});
