import { test, expect } from '@playwright/test';
import { applySession, createConfirmedUser, createPostViaApi } from './helpers';

/**
 * Jornada da virtualização do feed (#627): com dezenas de posts
 * carregados (duas páginas), só a janela visível fica montada — o
 * número de <article> no DOM fica limitado — e rolar até o fim
 * alcança o último post, com o carregamento infinito disparando
 * pela sentinela depois da lista virtual.
 */
test.describe('feed virtualizado', () => {
  test('rolagem longa monta só a janela e alcança o fim @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('autor');
    const visitor = await createConfirmedUser('visitante');
    const total = 30;
    for (let i = 1; i <= total; i += 1) {
      await createPostViaApi(author, {
        title: `Post longo ${i} de ${author.username}`,
        content: `Conteúdo do post longo ${i}.`,
      });
    }
    const lastTitle = `Post longo 1 de ${author.username}`;

    await applySession(page, visitor);
    await page.goto('/feed');

    // A primeira página monta só a janela (bem menos que os 20 da página).
    const articles = page.locator('article');
    await expect(articles.first()).toBeVisible();
    const mountedAtTop = await articles.count();
    expect(mountedAtTop).toBeGreaterThan(0);
    expect(mountedAtTop).toBeLessThan(20);

    // Rola até o fim: a sentinela carrega a segunda página e o post
    // mais antigo aparece, sem montar tudo de uma vez.
    const lastPost = page.locator('article', { hasText: lastTitle }).first();
    for (let attempt = 0; attempt < 12; attempt += 1) {
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(600);
      if (await lastPost.isVisible().catch(() => false)) break;
    }
    await expect(lastPost).toBeVisible();
    const mountedAtEnd = await articles.count();
    expect(mountedAtEnd).toBeLessThan(total);
  });
});
