import { test, expect } from '@playwright/test';
import { applySession, createConfirmedUser, createPostViaApi } from './helpers';

/**
 * Jornada da #1187: a lista de sugestões de @ do comentário abre
 * por cima da publicação seguinte do feed. A versão absoluta
 * ficava presa ao contexto do cartão e a parte de baixo da lista
 * renderizava atrás do cartão seguinte: a prova é o teste de
 * toque (elementFromPoint) no centro da última opção visível,
 * que na versão quebrada acerta o artigo seguinte.
 *
 * Isolamento: os posts são do próprio teste, com títulos únicos
 * por usuário descartável. Todos os usuários descartáveis têm
 * username começando com e2e, então digitar @e2e sempre rende
 * sugestões suficientes para encher a lista.
 */
test.describe('sugestões de @ do comentário sobre o feed (#1187)', () => {
  test('a lista abre inteira por cima da publicação seguinte @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('autor');

    // A publicação seguinte nasce primeiro: no feed ela fica
    // abaixo da publicação comentada.
    const nextTitle = `Publicação seguinte ${author.username}`;
    await createPostViaApi(author, {
      title: nextTitle,
      content: 'Conteúdo da publicação seguinte.',
    });
    const title = `Publicação comentada ${author.username}`;
    await createPostViaApi(author, {
      title,
      content: 'Conteúdo da publicação comentada.',
    });

    await applySession(page, author);
    await page.goto('/feed');
    const card = page.locator('article', { hasText: title });
    await expect(card.getByText(title)).toBeVisible();
    await card.getByRole('button', { name: /comentários/i }).click();

    const field = card.getByLabel(/novo comentário/i);
    await expect(field).toBeVisible();
    await field.click();
    await page.keyboard.type('@e2e', { delay: 40 });

    const list = page.getByRole('listbox', { name: 'Sugestões' });
    await expect(list).toBeVisible();
    const options = list.getByRole('option');
    await expect(options.nth(3)).toBeVisible();

    // A lista transborda o cartão comentado: sem transbordar, o
    // teste de toque abaixo não prova nada.
    const listBox = await list.boundingBox();
    const cardBox = await card.boundingBox();
    expect(listBox).not.toBeNull();
    expect(cardBox).not.toBeNull();
    expect(listBox!.y + listBox!.height).toBeGreaterThan(
      cardBox!.y + cardBox!.height + 40,
    );

    // O centro da última opção visível é tocável: quem recebe o
    // toque é a própria opção, não a publicação seguinte.
    const hit = await options.nth(3).evaluate((option) => {
      const rect = option.getBoundingClientRect();
      const target = document.elementFromPoint(
        rect.left + rect.width / 2,
        rect.top + rect.height / 2,
      );
      return target === option || option.contains(target);
    });
    expect(hit).toBe(true);

    // E a opção responde ao clique: escolher preenche a menção.
    await options.nth(3).click();
    await expect(field).toContainText('@e2e');
  });
});
