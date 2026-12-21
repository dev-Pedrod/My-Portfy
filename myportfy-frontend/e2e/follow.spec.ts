import { test, expect } from "@playwright/test";
import {
  applySession,
  createConfirmedUser,
  createPostViaApi,
  ensurePortfolioViaApi,
} from "./helpers";

/**
 * Jornada de seguidores (#260): seguir pelo perfil público,
 * ver o post de quem sigo (e o meu) no feed Seguindo, conferir a
 * lista de seguidores e deixar de seguir.
 */
test.describe("seguidores e feed Seguindo", () => {
  test("seguir, feed Seguindo e deixar de seguir @smoke", async ({ page }) => {
    const author = await createConfirmedUser("autor");
    const visitor = await createConfirmedUser("visitante");
    await ensurePortfolioViaApi(author);
    const authorTitle = `Post seguido ${author.username}`;
    const ownTitle = `Meu post ${visitor.username}`;
    await createPostViaApi(author, {
      title: authorTitle,
      content: "Conteúdo do autor seguido.",
    });
    await createPostViaApi(visitor, {
      title: ownTitle,
      content: "Conteúdo do próprio usuário.",
    });

    await applySession(page, visitor);

    // Antes de seguir, o feed Seguindo só tem o meu post.
    await page.goto("/feed?scope=following");
    await expect(page.getByText(ownTitle)).toBeVisible();
    await expect(page.getByText(authorTitle)).toHaveCount(0);

    // Portfólio público não exibe controles sociais (#297).
    await page.goto(`/${author.username}`);
    await expect(
      page.getByRole("button", { name: /^Seguir / }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: /Ver seguidores/ }),
    ).toHaveCount(0);

    // Seguir pelo perfil público: botão vira Seguindo e o
    // contador de seguidores sobe.
    await page.goto(`/u/${author.username}`);
    const profileHeader = page.getByLabel(`Perfil de ${author.fullName}`);
    await profileHeader.getByRole("button", { name: /^Seguir / }).click();
    await expect(
      profileHeader.getByRole("button", { name: /^Deixar de seguir / }),
    ).toBeVisible();
    // Seguir não se repete nos posts do perfil.
    await expect(page.getByRole("button", { name: /^Seguir / })).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: /Ver seguidores de .*, 1/ }),
    ).toBeVisible();

    // Lista de seguidores mostra quem seguiu.
    await page.getByRole("button", { name: /Ver seguidores de .*, 1/ }).click();
    const dialog = page.getByRole("dialog", { name: /Seguidores de/ });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(`@${visitor.username}`)).toBeVisible();
    await dialog.getByRole("button", { name: /Fechar seguidores/ }).click();

    // Feed Seguindo agora traz o autor seguido e continua com o meu.
    await page.goto("/feed");
    await page
      .getByRole("button", { name: "Seguindo", exact: true })
      .click();
    await expect(page).toHaveURL(/scope=following/);
    await expect(page.getByText(authorTitle)).toBeVisible();
    await expect(page.getByText(ownTitle)).toBeVisible();

    // Deixar de seguir pelo perfil remove do feed Seguindo.
    await page.goto(`/u/${author.username}`);
    const headerAgain = page.getByLabel(`Perfil de ${author.fullName}`);
    await headerAgain.getByRole("button", { name: /^Deixar de seguir / }).click();
    await expect(
      headerAgain.getByRole("button", { name: /^Seguir / }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Ver seguidores de .*, 0/ }),
    ).toBeVisible();

    await page.goto("/feed?scope=following");
    await expect(page.getByText(ownTitle)).toBeVisible();
    await expect(page.getByText(authorTitle)).toHaveCount(0);
  });
});
