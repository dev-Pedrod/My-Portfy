import { test, expect } from '@playwright/test';
import {
  addPhotoToPost,
  applySession,
  createConfirmedUser,
  createPostViaApi,
} from './helpers';

/**
 * Jornada da abertura instantânea do post (#858): quem já está com o
 * post na tela (feed) abre o modal com ele na hora, sem o load global
 * da marca, enquanto o GET do detalhe corre em segundo plano (é ele
 * que registra o retorno no servidor). Sem o post em mãos (link
 * direto), o modal mostra o skeleton regional do post (#636), nunca
 * o load global. As duas jornadas seguram a resposta do detalhe por
 * uma comporta: o conteúdo/skeleton precisa aparecer ANTES de ela
 * voltar, senão o teste não prova nada.
 */
test.describe('abertura instantânea do post', () => {
  test('pelo feed, o modal pinta o post com o detalhe ainda em voo @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('autor');
    const visitor = await createConfirmedUser('visitante');
    const title = `Post instantâneo de ${author.username}`;
    const postId = await createPostViaApi(author, {
      title,
      content: 'Conteúdo que já estava no feed.',
    });
    // Com foto para o clique abrir o detalhe também no PC
    // (#1109: post sem foto não abre no desktop).
    await addPhotoToPost(author, postId);

    let releaseDetail!: () => void;
    const detailGate = new Promise<void>((resolve) => {
      releaseDetail = resolve;
    });
    await page.route(`**/posts/${postId}`, async (route) => {
      await detailGate;
      await route.continue();
    });

    await applySession(page, visitor);
    await page.goto('/feed');
    const card = page.locator('article').filter({ hasText: title }).first();
    await expect(card).toBeVisible();

    await card.getByText(title).click();

    const detail = page.getByRole('dialog', { name: /publicação/i });
    await expect(detail).toBeVisible();
    // O detalhe ainda não respondeu (comporta fechada): o que está
    // pintado veio do post do feed, não da rede.
    await expect(detail.getByText(title)).toBeVisible();
    await expect(
      detail.getByText('Conteúdo que já estava no feed.'),
    ).toBeVisible();
    await expect(detail.getByLabel('Carregando...')).toHaveCount(0);

    releaseDetail();
    // Com o detalhe de volta, o post segue aberto, atualizado no lugar.
    await expect(detail.getByText(title)).toBeVisible();
    await expect(detail.getByLabel('Carregando...')).toHaveCount(0);
  });

  test('por link direto, o modal mostra o skeleton do post, nunca o load global', async ({
    page,
  }) => {
    const author = await createConfirmedUser('autor');
    const visitor = await createConfirmedUser('visitante');
    const title = `Post de link direto de ${author.username}`;
    const postId = await createPostViaApi(author, {
      title,
      content: 'Conteúdo do link direto.',
    });
    // Com foto: sem foto, no PC o link direto cai no feed (#1109)
    // assim que o detalhe responde, e o modal não assentaria.
    await addPhotoToPost(author, postId);

    let releaseDetail!: () => void;
    const detailGate = new Promise<void>((resolve) => {
      releaseDetail = resolve;
    });
    await page.route(`**/posts/${postId}`, async (route) => {
      await detailGate;
      await route.continue();
    });

    await applySession(page, visitor);
    await page.goto(`/post/${postId}`);

    const detail = page.getByRole('dialog', { name: /publicação/i });
    await expect(detail).toBeVisible();
    // Sem seed, a espera é o skeleton regional do post (#636).
    await expect(detail.getByText('Carregando publicações')).toHaveCount(1);
    await expect(detail.getByLabel('Carregando...')).toHaveCount(0);
    await expect(detail.getByText(title)).toHaveCount(0);

    releaseDetail();
    await expect(detail.getByText(title)).toBeVisible();
    await expect(detail.getByText('Carregando publicações')).toHaveCount(0);
  });
});
