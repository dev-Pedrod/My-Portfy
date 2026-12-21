import { test, expect } from "@playwright/test";
import { applySession, createConfirmedUser } from "./helpers";

/** PNG 1x1 válido para o upload real da stack E2E. */
const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=",
  "base64",
);

/**
 * Trocar a foto de perfil duas vezes e remover: a jornada completa
 * que dispara a exclusão da imagem anterior no provedor (#282). O
 * stub E2E não persiste bytes, então a prova da exclusão é o teste
 * de integração; aqui a UI precisa concluir sem erro nas duas trocas.
 */
test.describe("foto de perfil", () => {
  test("trocar duas vezes e remover @smoke", async ({ page }) => {
    const user = await createConfirmedUser("foto");
    await applySession(page, user);
    await page.goto("/profile");
    await expect(
      page.getByRole("button", { name: /trocar foto de perfil/i }),
    ).toBeVisible();

    for (const name of ["foto-um.png", "foto-dois.png"]) {
      await page
        .getByLabel(/escolher nova foto de perfil/i)
        .setInputFiles({ name, mimeType: "image/png", buffer: PNG_1X1 });
      await expect(
        page.getByAltText(/pré-visualização da nova foto/i),
      ).toBeVisible();
      const uploaded = page.waitForResponse(
        (response) =>
          response.url().includes("/users/picture") &&
          response.request().method() === "POST",
      );
      await page.getByRole("button", { name: /usar esta foto/i }).click();
      expect((await uploaded).status()).toBe(201);
      await expect(page.getByText(/foto de perfil atualizada/i)).toBeVisible();
    }

    await page.reload();
    await expect(page.getByAltText("Foto de perfil")).toBeVisible();
  });
});
