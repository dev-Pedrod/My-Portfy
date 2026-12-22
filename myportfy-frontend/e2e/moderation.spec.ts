import { test, expect } from "@playwright/test";
import {
  applySession,
  createConfirmedUser,
  createPostViaApi,
} from "./helpers";

/**
 * Jornada de denúncia (#262): denunciar publicação pelo menu com
 * motivo da lista fechada; segunda denúncia do mesmo usuário é
 * idempotente (mesma confirmação, sem oráculo); fila de moderação
 * não abre para usuário comum.
 */
test.describe("denúncia e moderação", () => {
  test("denunciar publicação pelo menu @smoke", async ({ page }) => {
    const author = await createConfirmedUser("autor");
    const visitor = await createConfirmedUser("visitante");
    const title = `Post para denunciar ${author.username}`;
    await createPostViaApi(author, {
      title,
      content: "Conteúdo para denunciar.",
    });

    await applySession(page, visitor);
    await page.goto("/feed?scope=general");
    const card = page.locator("article").filter({ hasText: title }).first();
    await expect(card).toBeVisible({ timeout: 20_000 });

    await card.getByRole("button", { name: "Opções da publicação" }).click();
    await card.getByRole("menuitem", { name: "Denunciar publicação" }).click();
    const dialog = page.getByRole("dialog", { name: "Denunciar publicação" });
    await expect(dialog).toBeVisible({ timeout: 20_000 });
    // Foco entra no diálogo e Esc fecha devolvendo o foco.
    await expect(dialog.locator(":focus")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await card.getByRole("button", { name: "Opções da publicação" }).click();
    await card.getByRole("menuitem", { name: "Denunciar publicação" }).click();
    await expect(dialog).toBeVisible({ timeout: 20_000 });
    await dialog.getByLabel("Spam").check();
    await dialog
      .getByLabel("Detalhes da denúncia (opcional)")
      .fill("Parece spam repetido.");
    await dialog.getByRole("button", { name: "Enviar denúncia" }).click();
    await expect(page.getByText(/denúncia enviada/i).last()).toBeVisible({
      timeout: 20_000,
    });
    await expect(dialog).toHaveCount(0);

    // Denunciar de novo: idempotente, mesma confirmação da primeira.
    await card.getByRole("button", { name: "Opções da publicação" }).click();
    await card.getByRole("menuitem", { name: "Denunciar publicação" }).click();
    await expect(dialog).toBeVisible({ timeout: 20_000 });
    await dialog.getByRole("button", { name: "Enviar denúncia" }).click();
    await expect(page.getByText(/denúncia enviada/i).last()).toBeVisible({
      timeout: 20_000,
    });
    await expect(dialog).toHaveCount(0);

    // Fila é só de admin: usuário comum vê a recusa, sem casos.
    await page.goto("/moderacao");
    await expect(
      page.getByRole("heading", { name: "Moderação" }),
    ).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(/só para administradores/i)).toBeVisible({
      timeout: 20_000,
    });
    // Seção de ocultos restauráveis também não vaza para não-admin.
    await expect(
      page.getByRole("heading", {
        name: "Ocultos aguardando restauração",
      }),
    ).toHaveCount(0);
  });
});
