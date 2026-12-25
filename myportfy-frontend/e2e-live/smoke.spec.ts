import { test, expect, type Page } from '@playwright/test';

/**
 * Jornadas que não podem quebrar no ambiente publicado (#630).
 * Sem credenciais de smoke no ambiente, só as públicas rodam; as
 * autenticadas entram quando SMOKE_USERNAME/SMOKE_PASSWORD
 * existem (conta dedicada). No workflow agendado
 * (SMOKE_REQUIRE_AUTH=1), a ausência das credenciais é uma falha
 * explícita, nunca uma suíte pela metade em silêncio. O primeiro
 * acesso acorda a API do plano gratuito — os timeouts da config
 * já contam com isso.
 */

const username = process.env.SMOKE_USERNAME;
const password = process.env.SMOKE_PASSWORD;
const hasCredentials = Boolean(username && password);
const requireAuth = process.env.SMOKE_REQUIRE_AUTH === '1';

/** A casca renderizou de verdade (nada de tela branca). */
async function expectAppRendered(page: Page) {
  await expect(page.locator('#root')).not.toBeEmpty();
  await expect(page.locator('body')).not.toContainText('Algo deu errado');
}

test.describe('smoke público', () => {
  test('página de login renderiza o formulário', async ({ page }) => {
    await page.goto('/signin');
    await expectAppRendered(page);
    await expect(page.getByLabel(/e-mail|usuário/i).first()).toBeVisible();
    await expect(page.getByLabel(/senha/i).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /entrar/i })).toBeVisible();
  });

  test('portfólio público abre com conteúdo', async ({ page }) => {
    await page.goto('/vitruvio');
    await expectAppRendered(page);
    await expect(page.getByText(/vitruvio/i).first()).toBeVisible();
  });
});

test.describe('configuração da suíte', () => {
  test.skip(!requireAuth, 'só no workflow agendado');

  test('credenciais de smoke configuradas', () => {
    expect(
      hasCredentials,
      'SMOKE_USERNAME/SMOKE_PASSWORD ausentes: configure os secrets da conta de smoke',
    ).toBe(true);
  });
});

test.describe('smoke autenticado', () => {
  test.beforeEach(async ({ page }) => {
    test.skip(!hasCredentials, 'sem SMOKE_USERNAME/SMOKE_PASSWORD no ambiente');
    await page.goto('/signin');
    await page
      .getByLabel(/e-mail|usuário/i)
      .first()
      .fill(username!);
    await page.getByLabel(/senha/i).first().fill(password!);
    await page.getByRole('button', { name: /entrar/i }).click();
    await expect(page).toHaveURL(/\/feed/);
  });

  test('feed abre e o detalhe mostra os comentários', async ({ page }) => {
    await expectAppRendered(page);
    const firstPost = page.locator('article').first();
    await expect(firstPost).toBeVisible();
    await firstPost.locator('p').first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    // A superfície da tela branca de 24/12: a seção de comentários
    // do detalhe precisa renderizar, com campo de escrita ou lista.
    await expect(dialog.getByPlaceholder(/coment/i).first()).toBeVisible();
  });

  test('publicar e apagar uma publicação de smoke', async ({ page }) => {
    const title = `Smoke ${Date.now()}`;
    await page
      .getByPlaceholder(/criar publicação|compartilhe/i)
      .first()
      .click();
    const composer = page.getByRole('dialog');
    await expect(composer).toBeVisible();
    await composer.getByLabel(/título/i).fill(title);
    await composer
      .getByLabel(/conteúdo|descrição/i)
      .fill('Publicação automática da suíte smoke pós-publicação.');
    await composer.getByRole('button', { name: /publicar/i }).click();
    const mine = page.locator('article', { hasText: title }).first();
    await expect(mine).toBeVisible();
    await mine.getByRole('button', { name: /excluir/i }).click();
    const confirm = page.getByRole('dialog');
    await confirm.getByRole('button', { name: /excluir|confirmar/i }).click();
    await expect(page.locator('article', { hasText: title })).toHaveCount(0);
  });
});
