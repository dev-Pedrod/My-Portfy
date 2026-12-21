import { test, expect, type Page } from "@playwright/test";
import { PNG } from "pngjs";
import { applySession, createConfirmedUser, createPostViaApi, SEED_POST_TITLE } from "./helpers";

/** PNG válido gerado na hora; o 1x1 em base64 é rejeitado pelo back. */
function solidPng(): Buffer {
  const png = new PNG({ width: 64, height: 64 });
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = 92;
    png.data[i + 1] = 235;
    png.data[i + 2] = 174;
    png.data[i + 3] = 255;
  }
  return PNG.sync.write(png);
}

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

  // @smoke: registrar reacao ja quebrou em producao sem a rede de
  // regressao pegar (jornada fora do smoke de PR); nao rebaixar.
  test("reagir, comentar, responder em thread e mencionar @smoke", async ({ page }) => {
    const author = await createConfirmedUser("dono");
    const visitor = await createConfirmedUser("visitante");
    const id = await createPostViaApi(author, {
      title: `Interações ${author.username}`,
      content: "Publicação para reações e comentários.",
    });

    await applySession(page, visitor);
    const dialog = await openPost(page, id);

    const react = dialog.getByRole("button", { name: /reagir à publicação/i });
    // Espera a resposta da API: aria-pressed sozinho e otimista e
    // nao prova que a reacao registrou no servidor.
    const seen: string[] = [];
    page.on("response", (response) => {
      seen.push(`${response.request().method()} ${response.url()} ${response.status()}`);
    });
    const registered = page.waitForResponse(
      (response) =>
        response.url().includes(`/posts/${id}/reactions/me`) &&
        response.request().method() === "PUT",
      { timeout: 20_000 },
    );
    await react.click();
    const response = await registered.catch(async () => {
      throw new Error(
        `PUT de reacao nao aconteceu; url=${page.url()} ` +
          `aria-pressed=${await react.getAttribute("aria-pressed").catch(() => "?")} ` +
          `respostas=${seen.slice(-15).join(" | ")}`,
      );
    });
    expect(response.status()).toBe(200);
    // Com a reacao aplicada o rotulo vira "Remover reacao".
    await expect(
      dialog.getByRole("button", { name: /remover reação/i }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText(/não foi possível registrar a reação/i)).toHaveCount(0);

    // Persiste apos recarregar: reacao vem do servidor, nao do
    // estado otimista da tela.
    await page.reload();
    const reopened = page.getByRole("dialog", { name: /publicação/i });
    await expect(reopened).toBeVisible();
    await expect(
      reopened.getByRole("button", { name: /remover reação/i }),
    ).toHaveAttribute("aria-pressed", "true");

    const commentText = `Comentário de ${visitor.username} para @${author.username}`;
    await dialog.getByLabel(/novo comentário/i).fill(commentText);
    await dialog.getByRole("button", { name: /^comentar$/i }).click();
    await expect(dialog.getByText(commentText)).toBeVisible();

    // Resposta em thread com imagem pelo mesmo anexo do comentário.
    await dialog.getByRole("button", { name: /^responder$/i }).first().click();
    await dialog.getByLabel(/responder comentário/i).fill("Resposta na thread E2E");
    await dialog.getByLabel(/anexar imagem ou gif à resposta/i).setInputFiles({
      name: "resposta.png",
      mimeType: "image/png",
      buffer: solidPng(),
    });
    await expect(dialog.getByAltText(/pré-visualização do anexo/i)).toBeVisible();
    await dialog.getByRole("button", { name: /^responder$/i }).last().click();
    await expect(dialog.getByText("Resposta na thread E2E")).toBeVisible();
    await expect(dialog.getByAltText("Imagem do comentário")).toBeVisible();

    // Persiste apos recarregar: imagem vem do servidor.
    await page.reload();
    const afterReload = page.getByRole("dialog", { name: /publicação/i });
    await expect(afterReload.getByText("Resposta na thread E2E")).toBeVisible();
    await expect(afterReload.getByAltText("Imagem do comentário")).toBeVisible();
  });
});
