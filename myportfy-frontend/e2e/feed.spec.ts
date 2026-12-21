import { test, expect, type Page } from "@playwright/test";
import { applySession, createConfirmedUser, createPostViaApi, SEED_POST_TITLE } from "./helpers";

async function openPost(page: Page, id: number) {
  await page.goto(`/post/${id}`);
  const dialog = page.getByRole("dialog", { name: /publicação/i });
  await expect(dialog).toBeVisible();
  return dialog;
}

test.describe("feed e publicações", () => {
  test("feed público lê sem login @smoke", async ({ browser }) => {
    const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await context.newPage();
    await page.goto("/feed");
    await expect(page.getByText(SEED_POST_TITLE).first()).toBeVisible();
    await context.close();
  });

  test("criar publicação pela tela com hashtag de categoria @smoke", async ({ page }) => {
    const author = await createConfirmedUser("autor");
    await applySession(page, author);
    const title = `Jornada ${author.username}`;
    await page.goto("/feed");
    await page.getByRole("button", { name: /criar publicação/i }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel(/título \(opcional\)/i).fill(title);
    await dialog
      .getByRole("textbox", { name: /conteúdo da publicação/i })
      .fill("Conteúdo da jornada E2E #Tecnologia");
    // O autocomplete da hashtag abre sobre o rodapé do diálogo:
    // escolher a categoria fecha a lista e vincula o chip.
    await dialog.getByRole("option", { name: /tecnologia/i }).click();
    await dialog.getByRole("button", { name: /^publicar$/i }).click();

    await expect(page.getByText(title)).toBeVisible();
    // #Tecnologia vincula a categoria existente e vira filtro do feed.
    await expect(page.getByText("Tecnologia").first()).toBeVisible();
  });

  test("editar e excluir a própria publicação", async ({ page }) => {
    const author = await createConfirmedUser("editor");
    const id = await createPostViaApi(author, {
      title: `Editar ${author.username}`,
      content: "Texto antes da edição.",
    });
    await applySession(page, author);
    const dialog = await openPost(page, id);

    await dialog.getByRole("button", { name: /opções da publicação/i }).click();
    await dialog.getByRole("menuitem", { name: /^editar$/i }).click();
    const editor = page.getByRole("dialog", { name: /editar publicação/i });
    await editor.getByLabel(/título \(opcional\)/i).fill(`Editado ${author.username}`);
    await editor.getByRole("button", { name: /^salvar$/i }).click();
    await expect(page.getByText(`Editado ${author.username}`).first()).toBeVisible();

    await dialog.getByRole("button", { name: /opções da publicação/i }).click();
    await dialog.getByRole("menuitem", { name: /^excluir$/i }).click();
    await page.getByRole("button", { name: /^confirmar$/i }).click();
    await expect(page.getByText("Publicação removida").first()).toBeVisible();
  });

  test("reagir, comentar, responder em thread e mencionar", async ({ page }) => {
    const author = await createConfirmedUser("dono");
    const visitor = await createConfirmedUser("visitante");
    const id = await createPostViaApi(author, {
      title: `Interações ${author.username}`,
      content: "Publicação para reações e comentários.",
    });

    await applySession(page, visitor);
    const dialog = await openPost(page, id);

    const react = dialog.getByRole("button", { name: /reagir à publicação/i });
    await react.click();
    await expect(react).toHaveAttribute("aria-pressed", "true");

    const commentText = `Comentário de ${visitor.username} para @${author.username}`;
    await dialog.getByLabel(/novo comentário/i).fill(commentText);
    await dialog.getByRole("button", { name: /^comentar$/i }).click();
    await expect(dialog.getByText(commentText)).toBeVisible();

    // Resposta em thread do próprio comentário.
    await dialog.getByRole("button", { name: /^responder$/i }).first().click();
    await dialog.getByLabel(/responder comentário/i).fill("Resposta na thread E2E");
    await dialog.getByRole("button", { name: /^responder$/i }).last().click();
    await expect(dialog.getByText("Resposta na thread E2E")).toBeVisible();
  });
});
