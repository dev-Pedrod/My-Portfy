import { test, expect } from "@playwright/test";
import {
  API_URL,
  applySession,
  createConfirmedUser,
  createPostViaApi,
} from "./helpers";

/**
 * Jornada de relevância (#261): padrão é mais recentes; ao trocar
 * para Relevância, o post engajado sobe acima do mais novo sem
 * engajamento, a escolha fica na URL e voltar a recentes restaura.
 */
test.describe("ordenação do feed", () => {
  test("relevância sobe post engajado e recentes restaura @smoke", async ({
    page,
  }) => {
    const author = await createConfirmedUser("autor");
    const visitor = await createConfirmedUser("visitante");
    const engagedTitle = `Post engajado ${author.username}`;
    const engagedId = await createPostViaApi(author, {
      title: engagedTitle,
      content: "Post que recebe reação e comentário.",
    });
    const newestTitle = `Post novo ${visitor.username}`;
    await createPostViaApi(visitor, {
      title: newestTitle,
      content: "Post mais novo, sem engajamento.",
    });

    // Visitante reage e comenta no post do autor via API.
    const react = await fetch(
      `${API_URL}/posts/${engagedId}/reactions/me`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Cookie: visitor.cookieHeader,
        },
        body: JSON.stringify({ type: "LIKE" }),
      },
    );
    expect(react.ok).toBeTruthy();
    const comment = await fetch(`${API_URL}/posts/${engagedId}/comments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: visitor.cookieHeader,
      },
      body: JSON.stringify({ content: "Comentário para relevância" }),
    });
    expect(comment.ok).toBeTruthy();

    await applySession(page, visitor);
    await page.goto("/feed?scope=general&sort=recent");
    const titles = page.locator("article h2, article h3");
    await expect(page.getByText(newestTitle)).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText(engagedTitle)).toBeVisible({
      timeout: 20_000,
    });
    // Mais recentes: o novo vem antes do engajado.
    const recentOrder = await titles.allTextContents();
    expect(recentOrder.indexOf(newestTitle)).toBeLessThan(
      recentOrder.indexOf(engagedTitle),
    );

    await page.getByRole("button", { name: "Relevância" }).click();
    await expect(page).toHaveURL(/sort=relevant/);
    await expect
      .poll(
        async () => {
          const order = await titles.allTextContents();
          return order.indexOf(engagedTitle) < order.indexOf(newestTitle);
        },
        { timeout: 20_000 },
      )
      .toBe(true);

    await page.getByRole("button", { name: "Mais recentes" }).click();
    await expect(page).not.toHaveURL(/sort=relevant/);
    await expect
      .poll(
        async () => {
          const order = await titles.allTextContents();
          return order.indexOf(newestTitle) < order.indexOf(engagedTitle);
        },
        { timeout: 20_000 },
      )
      .toBe(true);
  });
});
