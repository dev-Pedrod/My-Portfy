import { test, expect } from '@playwright/test';
import { applySession, createConfirmedUser, createPostViaApi } from './helpers';

/**
 * Jornada de favoritar/salvos (#263): salvar pelo card, ver em
 * /salvos, persistir após recarregar e remover dos salvos.
 */
test.describe('favoritar e salvos', () => {
  test('salvar post, ver em salvos e remover @smoke', async ({ page }) => {
    const author = await createConfirmedUser('autor');
    const visitor = await createConfirmedUser('visitante');
    const title = `Post para salvar ${author.username}`;
    await createPostViaApi(author, {
      title,
      content: 'Conteúdo para favoritar.',
    });

    await applySession(page, visitor);
    await page.goto('/feed?scope=general');
    const card = page.locator('article').filter({ hasText: title }).first();
    await expect(card).toBeVisible({ timeout: 20_000 });

    await card.getByRole('button', { name: 'Salvar post' }).click();
    await expect(
      card.getByRole('button', { name: 'Remover dos salvos' }),
    ).toBeVisible({ timeout: 20_000 });

    // Persiste após recarregar: vem do servidor.
    await page.reload();
    const reloaded = page.locator('article').filter({ hasText: title }).first();
    await expect(reloaded).toBeVisible({ timeout: 20_000 });
    await expect(
      reloaded.getByRole('button', { name: 'Remover dos salvos' }),
    ).toBeVisible({ timeout: 20_000 });

    // Tela de salvos lista o post; remover esvazia.
    await page.goto('/salvos');
    await expect(page.getByRole('heading', { name: 'Salvos' })).toBeVisible({
      timeout: 20_000,
    });
    const saved = page.locator('article').filter({ hasText: title }).first();
    await expect(saved).toBeVisible({ timeout: 20_000 });
    await saved.getByRole('button', { name: 'Remover dos salvos' }).click();
    await expect(page.getByText(title)).toHaveCount(0, { timeout: 20_000 });
    await expect(page.getByText(/nenhum post salvo ainda/i)).toBeVisible({
      timeout: 20_000,
    });
  });

  // #1063: o carregamento dos Salvos mostrava só o texto
  // "Carregando salvos...", diferente do feed. A jornada segura
  // a primeira resposta dos favoritos numa comporta para
  // conferir o estado de carregamento de verdade: o skeleton
  // de posts (status "Carregando publicações") na tela e o
  // texto antigo fora dela; ao soltar, o conteúdo entra e o
  // skeleton sai.
  test('carregamento dos salvos mostra o skeleton de posts @smoke', async ({
    page,
  }) => {
    const visitor = await createConfirmedUser('visitante');
    await applySession(page, visitor);

    let releaseFavorites!: () => void;
    const favoritesGate = new Promise<void>((resolve) => {
      releaseFavorites = resolve;
    });
    let favoritesHeld = false;
    await page.route(/\/api\/posts\/favorites(\?|$)/, async (route) => {
      if (route.request().method() !== 'GET' || favoritesHeld) {
        return route.continue();
      }
      favoritesHeld = true;
      await favoritesGate;
      return route.continue();
    });

    await page.goto('/salvos');
    await expect(page.getByRole('heading', { name: 'Salvos' })).toBeVisible({
      timeout: 20_000,
    });
    await expect(
      page
        .getByRole('status')
        .filter({ hasText: 'Carregando publicações' })
        .first(),
    ).toBeAttached();
    await expect(page.getByText('Carregando salvos...')).toHaveCount(0);

    releaseFavorites();

    await expect(page.getByText(/nenhum post salvo ainda/i)).toBeVisible({
      timeout: 20_000,
    });
    await expect(
      page.getByRole('status').filter({ hasText: 'Carregando publicações' }),
    ).toHaveCount(0);
  });
});
