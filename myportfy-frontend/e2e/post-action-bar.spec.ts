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
 * (o botão Voltar mora nela desde a primeira pintura).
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
 * Jornada da #1066: na barra de ações do post, salvar e denunciar
 * ficam no canto direito (reações e comentários à esquerda) e todo
 * botão da barra tem tooltip. Conferido no feed e no post aberto,
 * nos projetos desktop e mobile.
 */

/** Rola o feed até o card montar na janela virtualizada (#1086). */
async function revealCard(page: Page, card: Locator): Promise<void> {
  await expect(async () => {
    if (await card.isVisible()) return;
    await page.evaluate(() => window.scrollBy(0, window.innerHeight));
    expect(await card.isVisible()).toBe(true);
  }).toPass({ timeout: 30_000, intervals: [300, 500, 1_000] });
}

/**
 * Caixa da barra de ações em si: o ancestral comum mais fundo do
 * botão de reação e do de denunciar. É dentro da barra que a
 * #1066 arruma esquerda e direita — medir pelo cartão inteiro
 * era a leitura do detalhe de uma coluna só; no post aberto em
 * duas colunas do PC (#1109) a barra mora na coluna da conversa
 * e o cartão cobre palco + coluna. No feed e no celular a barra
 * continua atravessando o cartão, então a referência não muda
 * de significado.
 */
async function actionBarBox(reaction: Locator, report: Locator) {
  const reactionHandle = await reaction.elementHandle();
  const reportHandle = await report.elementHandle();
  if (!reactionHandle || !reportHandle) return null;
  return reactionHandle.evaluate((anchor, other) => {
    const ancestors = new Set<Element>();
    let node: Element | null = anchor;
    while (node) {
      ancestors.add(node);
      node = node.parentElement;
    }
    let common: Element | null = other;
    while (common && !ancestors.has(common)) {
      common = common.parentElement;
    }
    if (!common) return null;
    const rect = common.getBoundingClientRect();
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
  }, reportHandle);
}

/**
 * A barra dentro do escopo (card do feed ou diálogo do post
 * aberto): tooltips dos botões e geometria — reação na metade
 * esquerda, salvar na metade direita e colado no canto da barra.
 */
async function expectActionBar(scope: Locator): Promise<void> {
  const reaction = scope.getByRole('button', {
    name: /Reagir à publicação|Remover reação/,
  });
  const comments = scope.getByRole('button', { name: /Comentários/ });
  const save = scope.getByRole('button', { name: 'Salvar post' });
  const report = scope.getByRole('button', { name: 'Denunciar publicação' });

  await expect(reaction).toHaveAttribute('title', /.+/);
  await expect(comments).toHaveAttribute('title', 'Comentários');
  await expect(save).toHaveAttribute('title', 'Salvar post');
  await expect(report).toHaveAttribute('title', 'Denunciar publicação');

  const scopeBox = await actionBarBox(reaction, report);
  const reactionBox = await reaction.boundingBox();
  const saveBox = await save.boundingBox();
  const reportBox = await report.boundingBox();
  expect(scopeBox).not.toBeNull();
  expect(reactionBox).not.toBeNull();
  expect(saveBox).not.toBeNull();
  expect(reportBox).not.toBeNull();
  if (!scopeBox || !reactionBox || !saveBox || !reportBox) return;

  const middle = scopeBox.x + scopeBox.width / 2;
  // Reação na metade esquerda; salvar e denunciar na direita.
  expect(reactionBox.x + reactionBox.width).toBeLessThan(middle);
  expect(saveBox.x).toBeGreaterThan(middle);
  expect(reportBox.x).toBeGreaterThan(middle);
  // Salvar é o último do grupo: denunciar vem depois dele e o
  // grupo termina colado no canto direito da barra (a margem é
  // o respiro interno do post, nunca metade da barra).
  expect(reportBox.x).toBeGreaterThan(saveBox.x + saveBox.width);
  const rightGap =
    scopeBox.x + scopeBox.width - (reportBox.x + reportBox.width);
  expect(rightGap).toBeLessThan(scopeBox.width / 4);
}

test.describe('barra de ações do post (#1066)', () => {
  test('salvar e denunciar no canto direito, com tooltips, no feed e no post aberto @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('autor');
    const visitor = await createConfirmedUser('visitante');
    const title = `Post da barra de ações ${author.username}`;
    const postId = await createPostViaApi(author, {
      title,
      content: 'Conteúdo da jornada da barra de ações.',
    });
    // Com foto para o post aberto existir também no PC (#1109:
    // post sem foto não abre no desktop).
    await addPhotoToPost(author, postId);

    await applySession(page, visitor);
    await page.goto('/feed?scope=general');
    const card = page.locator('article').filter({ hasText: title }).first();
    await revealCard(page, card);
    await expect(card).toBeVisible({ timeout: 20_000 });

    // Feed: posição e tooltips, com o botão de reação ainda no
    // estado "Reagir".
    await expect(
      card.getByRole('button', { name: /Reagir à publicação/ }),
    ).toHaveAttribute('title', 'Reagir à publicação');
    await expectActionBar(card);

    // Reagindo pela UI, o tooltip vira "Remover reação" e o
    // contador ganha o tooltip "Ver quem reagiu".
    await card.getByRole('button', { name: /Reagir à publicação/ }).click();
    await expect(
      card.getByRole('button', { name: /Remover reação/ }),
    ).toHaveAttribute('title', 'Remover reação');
    await expect(
      card.getByRole('button', { name: /Ver quem reagiu/ }),
    ).toHaveAttribute('title', 'Ver quem reagiu');

    // Post aberto: a mesma barra, no cartão dentro do detalhe.
    await page.goto(`/post/${postId}`);
    const dialog = detailScope(page);
    await expect(dialog).toBeVisible();
    await expectActionBar(dialog.locator('article').first());
  });
});
