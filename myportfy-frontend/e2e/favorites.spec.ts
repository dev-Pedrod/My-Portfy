import { test, expect, type Locator, type Page } from '@playwright/test';
import { applySession, createConfirmedUser, createPostViaApi } from './helpers';

/**
 * Rola o feed até o card montar na janela da lista virtualizada
 * (#1086). O feed só monta no DOM a janela visível (mais o
 * overscan), e a suíte roda em paralelo contra a mesma stack: as
 * outras jornadas criam posts sem parar e empurram o post desta
 * para fora da janela inicial (ou da primeira página). Esperar
 * parado por um article que nunca monta era a causa das falhas
 * intermitentes na abertura e após o reload; rolar percorre a
 * lista (e a sentinela busca as próximas páginas) até o card
 * existir.
 */
async function revealCard(page: Page, card: Locator): Promise<void> {
  await expect(async () => {
    if (await card.isVisible()) return;
    await page.evaluate(() => window.scrollBy(0, window.innerHeight));
    expect(await card.isVisible()).toBe(true);
  }).toPass({ timeout: 30_000, intervals: [300, 500, 1_000] });
}

/**
 * Jornada de favoritar/salvos (#263): salvar pelo card, ver em
 * /salvos, persistir após recarregar e remover dos salvos.
 *
 * O clique em salvar é otimista: o rótulo do botão vira antes da
 * rede responder, então a asserção no rótulo não prova a
 * gravação. A jornada espera a resposta do PUT/DELETE antes de
 * recarregar ou navegar (#1086): a troca de documento cancela a
 * requisição em voo e o salvamento se perdia no servidor, de
 * forma intermitente sob a carga do CI.
 */
test.describe('favoritar e salvos', () => {
  test('salvar post, ver em salvos e remover @smoke', async ({ page }) => {
    const author = await createConfirmedUser('autor');
    const visitor = await createConfirmedUser('visitante');
    const title = `Post para salvar ${author.username}`;
    const postId = await createPostViaApi(author, {
      title,
      content: 'Conteúdo para favoritar.',
    });

    await applySession(page, visitor);
    await page.goto('/feed?scope=general');
    const card = page.locator('article').filter({ hasText: title }).first();
    await revealCard(page, card);
    await expect(card).toBeVisible({ timeout: 20_000 });

    const savedResponse = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.endsWith(
          `/posts/${postId}/favorite`,
        ) && response.request().method() === 'PUT',
      { timeout: 20_000 },
    );
    await card.getByRole('button', { name: 'Salvar post' }).click();
    expect((await savedResponse).status()).toBe(200);
    await expect(
      card.getByRole('button', { name: 'Remover dos salvos' }),
    ).toBeVisible({ timeout: 20_000 });

    // Persiste após recarregar: vem do servidor.
    await page.reload();
    const reloaded = page.locator('article').filter({ hasText: title }).first();
    await page.evaluate(() => window.scrollTo(0, 0));
    await revealCard(page, reloaded);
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
    const removedResponse = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.endsWith(
          `/posts/${postId}/favorite`,
        ) && response.request().method() === 'DELETE',
      { timeout: 20_000 },
    );
    await saved.getByRole('button', { name: 'Remover dos salvos' }).click();
    expect((await removedResponse).status()).toBe(200);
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
