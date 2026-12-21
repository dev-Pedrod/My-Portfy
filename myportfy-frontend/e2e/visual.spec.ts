import { test, expect } from "@playwright/test";
import { expectNoCriticalAxeViolations, expectVisualBaseline } from "./visual";

/**
 * Regressão visual (desktop e mobile, pelos projetos do Playwright)
 * nas telas-chave estáveis e axe sem violação crítica nas páginas
 * principais. Telas com conteúdo de usuário variável (feed) entram
 * no axe, não no screenshot, para a baseline não depender de dados.
 */
test.describe("regressão visual e acessibilidade", () => {
  // Telas públicas da baseline: deslogadas, sem depender da sessão.
  test.use({ storageState: { cookies: [], origins: [] } });
  test("home", async ({ page }, testInfo) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: /começar grátis|criar conta/i }).first()).toBeVisible();
    await expectVisualBaseline(page, testInfo, "home");
    await expectNoCriticalAxeViolations(page);
  });

  test("login", async ({ page }, testInfo) => {
    await page.goto("/signin");
    await expect(page.getByRole("button", { name: /^entrar$/i })).toBeVisible();
    await expectVisualBaseline(page, testInfo, "signin");
    await expectNoCriticalAxeViolations(page);
  });

  test("portfólio público do semente", async ({ page }, testInfo) => {
    await page.goto("/e2eseed");
    await expect(page.getByRole("heading").first()).toBeVisible();
    await expectVisualBaseline(page, testInfo, "portfolio");
    await expectNoCriticalAxeViolations(page);
  });

  test("feed sem violação crítica de acessibilidade", async ({ page }) => {
    await page.goto("/feed");
    await expect(page.getByRole("button", { name: /criar publicação/i }).first()).toBeVisible();
    await expectNoCriticalAxeViolations(page);
  });
});
