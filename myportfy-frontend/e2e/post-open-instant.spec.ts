import { test, expect, type Locator, type Page } from '@playwright/test';
import {
  addPhotoToPost,
  applySession,
  createConfirmedUser,
  createPostViaApi,
} from './helpers';

/**
 * Escopo do post aberto. No PC é o diálogo do detalhe (#1109);
 * no celular (até 820px) o post aberto é uma PÁGINA (#1156):
 * não há papel de diálogo e quem contém o detalhe é a casca da
 * página — a div direta do body que abriga a barra "Publicação"
 * (o botão Voltar mora nela desde a primeira pintura, antes
 * mesmo de o post carregar: é o que deixa o escopo valer também
 * para a espera do skeleton).
 */
function detailScope(page: Page): Locator {
  const viewport = page.viewportSize();
  if (viewport && viewport.width <= 820) {
    return page.locator('body > div:not(#root)', {
      has: page.getByRole('button', { name: 'Voltar' }),
    });
  }
  return page.getByRole('dialog', { name: /publicação/i });
}

/**
 * Jornada da abertura instantânea do post (#858): quem já está com o
 * post na tela (feed) abre o detalhe com ele na hora, sem o load global
 * da marca, enquanto o GET do detalhe corre em segundo plano (é ele
 * que registra o retorno no servidor). Sem o post em mãos (link
 * direto), o detalhe mostra o skeleton regional do post (#636), nunca
 * o load global. As duas jornadas seguram a resposta do detalhe por
 * uma comporta: o conteúdo/skeleton precisa aparecer ANTES de ela
 * voltar, senão o teste não prova nada.
 */
test.describe('abertura instantânea do post', () => {
  test('pelo feed, o detalhe pinta o post com a resposta ainda em voo @smoke', async ({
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

    const detail = detailScope(page);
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

  test('por link direto, o detalhe mostra o skeleton do post, nunca o load global', async ({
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
    // assim que o detalhe responde, e o detalhe não assentaria.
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

    const detail = detailScope(page);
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
