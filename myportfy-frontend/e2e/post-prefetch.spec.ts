import { test, expect } from '@playwright/test';
import {
  addPhotoToPost,
  applySession,
  createConfirmedUser,
  createPostViaApi,
  followViaApi,
} from './helpers';

/**
 * Jornada do prefetch por intenção (#629): parar o mouse sobre o
 * card antecipa os dados do detalhe; o clique em seguida abre o
 * modal já com o conteúdo, sem nova espera.
 *
 * O feed Geral é compartilhado pela suíte e os workers publicam em
 * paralelo (#1182): a jornada lê o feed Seguindo de um visitante
 * que só segue os dois autores dela, e acha o card pelo título do
 * próprio post, nunca pela posição. O post mais novo do outro autor
 * fica acima dele em toda execução.
 */
test.describe('prefetch por intenção', () => {
  test('hover no card antecipa o detalhe e o clique abre pronto, mesmo com post mais novo acima (PRE-01, PRE-02, PRE-03, PRE-04) @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('autor');
    const other = await createConfirmedUser('outro');
    const visitor = await createConfirmedUser('visitante');
    await followViaApi(visitor, author);
    await followViaApi(visitor, other);

    const title = `Post do prefetch de ${author.username}`;
    const newerTitle = `Post mais novo de ${other.username}`;
    const postId = await createPostViaApi(author, {
      title,
      content: 'Conteúdo antecipado pelo hover.',
    });
    // Com foto para o clique abrir o detalhe também no PC
    // (#1109: post sem foto não abre no desktop).
    await addPhotoToPost(author, postId);
    // Publicado depois: fica acima do card do teste.
    await createPostViaApi(other, {
      title: newerTitle,
      content: 'Publicado depois do post do prefetch.',
    });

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
    await page.goto('/feed?scope=following');
    const card = page
      .locator('article')
      .filter({ has: page.getByRole('heading', { name: title }) });
    await expect(card).toBeVisible();
    // O card do teste nunca é o primeiro: o post mais novo vem antes.
    await expect(page.locator('article').first()).toContainText(newerTitle);
    expect(detailRequests).toHaveLength(0);

    await card.hover();
    await expect
      .poll(() => detailRequests.length, { timeout: 5000 })
      .toBeGreaterThan(0);

    // Quem abre o detalhe é o título (e a capa), não o texto do
    // conteúdo: o clique vai no título do post.
    await card.getByText(title).click();
    await expect(
      page.getByRole('dialog').getByText('Conteúdo antecipado pelo hover.'),
    ).toBeVisible();
  });
});
