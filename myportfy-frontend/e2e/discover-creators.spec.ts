import { test, expect, type Page } from '@playwright/test';
import { applySession, createConfirmedUser, createPostViaApi } from './helpers';

/**
 * Jornada da descoberta de criadores (#1061): quem já segue todos
 * os autores do feed que está vendo vê o cartão "Criadores para
 * conhecer" preenchido pela reserva (`GET /users/discover`) e
 * consegue seguir um criador por ela.
 *
 * Isolamento: a jornada lê o feed Seguindo, onde só entra post
 * de quem o leitor segue (só o autor seguido) — a derivação fica
 * vazia e o cartão só pode ser preenchido pela descoberta. O
 * criador da reserva não é seguido, então o post dele não entra
 * nesse feed: se ele aparece no cartão, veio da descoberta. O
 * post dele é o último setup, para ser o mais recente na ordem
 * da descoberta. (Até a #1196 o isolamento era o filtro de
 * categoria do feed, que deixou de existir.)
 */
function waitForFollowBatch(page: Page) {
  return page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname.endsWith('/users/follows/batch') &&
      response.request().method() === 'POST',
    { timeout: 30_000 },
  );
}

test.describe('criadores para conhecer fora do feed (#1061)', () => {
  test('derivação vazia mostra a descoberta no cartão e seguir tira o criador @smoke', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name === 'mobile-chromium',
      'O cartão de sugestões é superfície do desktop: a coluna direita some abaixo de 1180px. No celular, a mesma lógica é coberta pelos testes unitários do FeedPage.',
    );

    const viewer = await createConfirmedUser('leitor');
    const followedAuthor = await createConfirmedUser('seguido');
    const creator = await createConfirmedUser('criador');

    const followedTitle = `Post do seguido ${followedAuthor.username}`;
    await createPostViaApi(followedAuthor, {
      title: followedTitle,
      content: 'Conteúdo do autor seguido.',
    });

    // O leitor segue o autor pela tela, como o usuário faz — e o
    // lote confirma no servidor antes de seguir a jornada.
    await applySession(page, viewer);
    await page.goto(`/u/${followedAuthor.username}`);
    const profileHeader = page.getByLabel(
      `Perfil de ${followedAuthor.fullName}`,
    );
    const followed = waitForFollowBatch(page);
    await profileHeader.getByRole('button', { name: /^Seguir / }).click();
    await expect(
      profileHeader.getByRole('button', { name: /^Deixar de seguir / }),
    ).toBeVisible();
    expect((await followed).status()).toBe(200);

    // O post do criador nasce por último: é o mais recente da
    // descoberta, e fora do feed Seguindo (o leitor não o segue).
    const creatorTitle = `Post do criador ${creator.username}`;
    await createPostViaApi(creator, {
      title: creatorTitle,
      content: 'Conteúdo do criador descoberto.',
    });

    const discoverResponse = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.endsWith('/users/discover') &&
        response.request().method() === 'GET',
      { timeout: 30_000 },
    );
    await page.goto('/feed?scope=following');

    // O feed Seguindo só tem o post do seguido (derivação vazia)
    // e o post do criador não está na lista: ele só pode aparecer
    // no cartão pela descoberta.
    await expect(page.getByText(followedTitle)).toBeVisible();
    await expect(page.getByText(creatorTitle)).toHaveCount(0);
    const discover = await discoverResponse;
    expect(discover.status()).toBe(200);
    const discovered = (await discover.json()) as { username: string }[];
    expect(discovered.map((item) => item.username)).toContain(creator.username);

    const card = page.getByLabel('Sugestões da comunidade');
    await expect(card.getByText(`@${creator.username}`)).toBeVisible();
    const followConfirmed = waitForFollowBatch(page);
    await card
      .getByRole('button', { name: `Seguir ${creator.fullName}` })
      .click();
    // Seguir pela reserva tira o criador do cartão na hora
    // (otimista), sem esperar nova busca.
    await expect(card.getByText(`@${creator.username}`)).toHaveCount(0);
    expect((await followConfirmed).status()).toBe(200);
  });
});
