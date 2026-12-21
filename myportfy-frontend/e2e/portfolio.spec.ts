import { test, expect } from "@playwright/test";
import { applySession, createConfirmedUser } from "./helpers";

test.describe("editor de portfólio", () => {
  test("alterar título, salvar, recarregar e ver o público igual ao preview @smoke", async ({
    page,
  }) => {
    const owner = await createConfirmedUser("portfolio");
    await applySession(page, owner);
    const headline = `Portfólio de ${owner.username}`;

    await page.goto("/editor");
    await page
      .getByRole("button", { name: /editar título principal/i })
      .click();
    await page.getByLabel(/título principal/i).fill(headline);
    await page.keyboard.press("Enter");

    await expect(page.getByText("Alterações pendentes")).toBeVisible();
    // Há dois "Salvar" (banner e painel de personalização).
    await page.getByRole("banner").getByRole("button", { name: /^salvar$/i }).click();
    await expect(page.getByText(/^salvo$/i)).toBeVisible();

    // Persistência: recarregar o editor mantém o título salvo.
    await page.reload();
    await expect(
      page.getByRole("button", { name: new RegExp(`editar título principal: ${headline}`, "i") }),
    ).toBeVisible();

    // Preview do editor e página pública mostram o mesmo título.
    await page.getByRole("button", { name: /pré-visualizar/i }).click();
    await expect(page.getByRole("heading", { name: headline })).toBeVisible();

    await page.goto(`/${owner.username}`);
    await expect(page.getByRole("heading", { name: headline })).toBeVisible();
    // Visitante/dono na página pública não vê controles de edição inline.
    await expect(
      page.getByRole("button", { name: /editar título principal/i }),
    ).toHaveCount(0);
  });
});
