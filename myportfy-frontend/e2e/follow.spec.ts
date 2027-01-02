import { test, expect } from '@playwright/test';
import {
  applySession,
  createConfirmedUser,
  createPostViaApi,
  ensurePortfolioViaApi,
} from './helpers';

/**
 * Jornada de seguidores (#260): seguir pelo perfil público,
 * ver o post de quem sigo (e o meu) no feed Seguindo, conferir a
 * lista de seguidores e deixar de seguir.
 *
 * Desde a #792 o seguir sai em lote (POST /users/follows/batch,
 * flush de 10s): a pintura do botão é otimista, mas a prova de
 * registro no servidor — lista de seguidores e feed Seguindo — é
 * a resposta do lote.
 */
function waitForFollowBatch(page: import('@playwright/test').Page) {
  return page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname.endsWith('/users/follows/batch') &&
      response.request().method() === 'POST',
    { timeout: 30_000 },
  );
}
test.describe('seguidores e feed Seguindo', () => {
  test('seguir, feed Seguindo e deixar de seguir @smoke', async ({ page }) => {
    const author = await createConfirmedUser('autor');
    const visitor = await createConfirmedUser('visitante');
    await ensurePortfolioViaApi(author);
    const authorTitle = `Post seguido ${author.username}`;
    const ownTitle = `Meu post ${visitor.username}`;
    await createPostViaApi(author, {
      title: authorTitle,
      content: 'Conteúdo do autor seguido.',
    });
    await createPostViaApi(visitor, {
      title: ownTitle,
      content: 'Conteúdo do próprio usuário.',
    });

    await applySession(page, visitor);

    // Antes de seguir, o feed Seguindo só tem o meu post.
    await page.goto('/feed?scope=following');
    await expect(page.getByText(ownTitle)).toBeVisible();
    await expect(page.getByText(authorTitle)).toHaveCount(0);

    // Portfólio público não exibe controles sociais (#297).
    await page.goto(`/p/${author.username}`);
    await expect(page.getByRole('button', { name: /^Seguir / })).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: /Ver seguidores/ }),
    ).toHaveCount(0);

    // Seguir pelo perfil público: botão vira Seguindo e o
    // contador de seguidores sobe (overlay da fila, na hora).
    await page.goto(`/u/${author.username}`);
    const profileHeader = page.getByLabel(`Perfil de ${author.fullName}`);
    const followed = waitForFollowBatch(page);
    await profileHeader.getByRole('button', { name: /^Seguir / }).click();
    await expect(
      profileHeader.getByRole('button', { name: /^Deixar de seguir / }),
    ).toBeVisible();
    // Seguir não se repete nos posts do perfil.
    await expect(page.getByRole('button', { name: /^Seguir / })).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: /Ver seguidores de .*, 1/ }),
    ).toBeVisible();
    // O lote confirma no servidor antes de conferir a lista.
    expect((await followed).status()).toBe(200);

    // Lista de seguidores mostra quem seguiu.
    await page.getByRole('button', { name: /Ver seguidores de .*, 1/ }).click();
    const dialog = page.getByRole('dialog', { name: /Seguidores de/ });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(`@${visitor.username}`)).toBeVisible();
    await dialog.getByRole('button', { name: /Fechar seguidores/ }).click();

    // Feed Seguindo agora traz o autor seguido e continua com o meu.
    await page.goto('/feed');
    await page.getByRole('button', { name: 'Seguindo', exact: true }).click();
    await expect(page).toHaveURL(/scope=following/);
    await expect(page.getByText(authorTitle)).toBeVisible();
    await expect(page.getByText(ownTitle)).toBeVisible();

    // Deixar de seguir pelo perfil remove do feed Seguindo.
    await page.goto(`/u/${author.username}`);
    const headerAgain = page.getByLabel(`Perfil de ${author.fullName}`);
    const unfollowed = waitForFollowBatch(page);
    await headerAgain
      .getByRole('button', { name: /^Deixar de seguir / })
      .click();
    await expect(
      headerAgain.getByRole('button', { name: /^Seguir / }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: /Ver seguidores de .*, 0/ }),
    ).toBeVisible();
    expect((await unfollowed).status()).toBe(200);

    await page.goto('/feed?scope=following');
    await expect(page.getByText(ownTitle)).toBeVisible();
    await expect(page.getByText(authorTitle)).toHaveCount(0);
  });
});

test.describe('seguir em rajada (#792)', () => {
  test('cliques colapsam e sai um lote só com o estado final', async ({
    page,
  }) => {
    const author = await createConfirmedUser('autor');
    const visitor = await createConfirmedUser('visitante');
    await ensurePortfolioViaApi(author);

    // A rede do lote fica segurada: os cliques pintam na hora e
    // colapsam na fila; ao soltar, um pedido só leva o estado
    // final (seguindo), como na rajada de reações da #788.
    type BatchBody = {
      items: Array<{ userId: string; following: boolean; at: number }>;
    };
    const batches: BatchBody[] = [];
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route('**/users/follows/batch', async (route) => {
      const body = route.request().postDataJSON() as BatchBody;
      batches.push(body);
      await gate;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          results: body.items.map((item) => ({
            userId: item.userId,
            status: 'APPLIED',
            code: null,
            following: item.following,
            followerCount: item.following ? 1 : 0,
          })),
        }),
      });
    });

    await applySession(page, visitor);
    await page.goto(`/u/${author.username}`);
    const profileHeader = page.getByLabel(`Perfil de ${author.fullName}`);
    const followButton = profileHeader.getByRole('button', {
      name: /^Seguir /,
    });
    const unfollowButton = profileHeader.getByRole('button', {
      name: /^Deixar de seguir /,
    });

    await followButton.click();
    await expect(unfollowButton).toBeVisible();
    await unfollowButton.click();
    await expect(followButton).toBeVisible();
    await followButton.click();
    await expect(unfollowButton).toBeVisible();

    // O flush (10s) sai com os três gestos já colapsados.
    await expect.poll(() => batches.length, { timeout: 20_000 }).toBe(1);
    expect(batches[0].items).toHaveLength(1);
    expect(batches[0].items[0].following).toBe(true);

    release();
    await expect(unfollowButton).toBeVisible();
  });
});
