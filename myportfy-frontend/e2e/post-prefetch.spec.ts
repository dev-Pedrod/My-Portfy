import { test, expect } from '@playwright/test';
import {
  addPhotoToPost,
  applySession,
  createConfirmedUser,
  createPostViaApi,
} from './helpers';

/**
 * Jornada do prefetch por intenção (#629): parar o mouse sobre o
 * card antecipa os dados do detalhe; o clique em seguida abre o
 * modal já com o conteúdo, sem nova espera.
 */
test.describe('prefetch por intenção', () => {
  test('hover no card antecipa o detalhe e o clique abre pronto @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('autor');
    const visitor = await createConfirmedUser('visitante');
    const postId = await createPostViaApi(author, {
      title: `Post do prefetch de ${author.username}`,
      content: 'Conteúdo antecipado pelo hover.',
    });
    // Com foto para o clique abrir o detalhe também no PC
    // (#1109: post sem foto não abre no desktop).
    await addPhotoToPost(author, postId);

    const detailRequests: string[] = [];
    page.on('request', (request) => {
      if (
        request.method() === 'GET' &&
        request.url().includes(`/posts/${postId}`)
      ) {
        detailRequests.push(request.url());
      }
    });

    await applySession(page, visitor);
    await page.goto('/feed');
    const card = page.locator('article').first();
    await expect(card).toBeVisible();
    expect(detailRequests).toHaveLength(0);

    await card.hover();
    await expect
      .poll(() => detailRequests.length, { timeout: 5000 })
      .toBeGreaterThan(0);

    // Quem abre o detalhe é o título (e a capa), não o texto do
    // conteúdo: o clique vai no título do post.
    await card.getByText(`Post do prefetch de ${author.username}`).click();
    await expect(
      page.getByRole('dialog').getByText('Conteúdo antecipado pelo hover.'),
    ).toBeVisible();
  });
});
