import { test as setup, expect } from "@playwright/test";
import {
  PASSWORD,
  confirmEmail,
  createPostViaApi,
  loginViaApi,
  loginViaUi,
  registerViaApi,
  SEED_POST_TITLE,
  waitForStack,
  type E2eUser,
} from "./helpers";

/**
 * Seed determinístico + autenticação reaproveitada: cria (ou reusa, em
 * rerun local sem reset do banco) o usuário semente, confirma o
 * e-mail pelo Mailpit, garante uma publicação semente no feed e salva
 * o estado de autenticação para os projetos desktop/mobile. Testes
 * que mutam dados criam usuários próprios; o semente é só leitura.
 */
export const SEED_USER: E2eUser = {
  username: "e2eseed",
  email: "e2eseed@e2e.local",
  fullName: "E2E Seed",
  password: PASSWORD,
  cookieHeader: "",
};


setup("seed e autenticação salva", async ({ page }) => {
  await waitForStack();

  try {
    await registerViaApi(SEED_USER);
    await confirmEmail(SEED_USER);
  } catch {
    // Rerun local contra banco não resetado: o semente já existe e já
    // está confirmado; o login abaixo prova isso.
  }
  await loginViaApi(SEED_USER);

  const search = await fetch(
    `${process.env.E2E_API_URL ?? "http://localhost:8080"}/posts?search=${encodeURIComponent(SEED_POST_TITLE)}`,
  );
  const found = search.ok ? await search.json() : { content: [] };
  if (!found.content?.some((post: { title?: string }) => post.title === SEED_POST_TITLE)) {
    await createPostViaApi(SEED_USER, {
      title: SEED_POST_TITLE,
      content: "Conteúdo determinístico da suíte E2E para leitura do feed público.",
    });
  }

  await loginViaUi(page, SEED_USER);
  await expect(page.getByText(SEED_POST_TITLE).first()).toBeVisible();
  await page.context().storageState({ path: "e2e/.auth/user.json" });
});
