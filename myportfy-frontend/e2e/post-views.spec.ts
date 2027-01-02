import { test, expect, type Page } from '@playwright/test';
import {
  API_URL,
  addPhotoToPost,
  applySession,
  createConfirmedUser,
  createPostViaApi,
  type E2eUser,
} from './helpers';

/**
 * Jornadas de visualizações (#622): o contador de pessoas únicas no
 * post, a configuração do autor nas configurações do perfil e a
 * regra de que buscar não conta como visto — só exibir no feed (ou
 * abrir o post) conta.
 */

async function setViewVisibility(
  user: E2eUser,
  visibility: 'PUBLIC' | 'ONLY_AUTHOR',
): Promise<void> {
  const me = await fetch(`${API_URL}/users/me`, {
    headers: { Cookie: user.cookieHeader },
  });
  const account = (await me.json()) as {
    fullName: string;
    version?: number;
  };
  const response = await fetch(`${API_URL}/users/me`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Cookie: user.cookieHeader,
    },
    body: JSON.stringify({
      fullName: account.fullName,
      viewCountVisibility: visibility,
      ...(account.version !== undefined ? { version: account.version } : {}),
    }),
  });
  expect(response.ok).toBeTruthy();
}

function postCard(page: Page, title: string) {
  return page.locator('article', { hasText: title });
}

function viewCounter(page: Page, title: string) {
  return postCard(page, title).getByLabel(/Visualizações:/);
}

/** Abre o feed e espera o lote de impressões do post sair. */
async function viewInFeed(page: Page, title: string): Promise<void> {
  const impressions = page.waitForRequest(
    (request) =>
      request.url().includes('/posts/impressions') &&
      request.method() === 'POST',
    { timeout: 25_000 },
  );
  await page.goto('/feed');
  const card = postCard(page, title);
  await card.scrollIntoViewIfNeeded();
  await impressions;
}

test.describe('contador de visualizações', () => {
  test('feed conta pessoa única; autor e todos veem o contador', async ({
    page,
  }, testInfo) => {
    const author = await createConfirmedUser('autor');
    const visitor = await createConfirmedUser('visitante');
    const title = `Post contado ${author.username}`;
    await createPostViaApi(author, {
      title,
      content: 'Conteúdo do post contado.',
    });

    // Antes de qualquer exibição, o autor vê o contador zerado.
    await applySession(page, author);
    await page.goto('/feed');
    await expect(viewCounter(page, title)).toHaveAttribute(
      'aria-label',
      /Visualizações: 0\./,
    );

    // O visitante exibe o post no feed: a impressão sai em lote e o
    // contador do autor sobe para 1 pessoa.
    await applySession(page, visitor);
    await viewInFeed(page, title);
    await applySession(page, author);
    await page.goto('/feed');
    await expect(viewCounter(page, title)).toHaveAttribute(
      'aria-label',
      /Visualizações: 1\./,
    );

    // Padrão público: o visitante também vê o contador.
    await applySession(page, visitor);
    await page.goto('/feed');
    await expect(viewCounter(page, title)).toHaveAttribute(
      'aria-label',
      /Visualizações: 1\./,
    );

    // Tooltip de hover (desktop): uma palavra, "Visualizações".
    if (testInfo.project.name !== 'mobile-chromium') {
      await viewCounter(page, title).hover();
      await expect(
        postCard(page, title).getByText('Visualizações', { exact: true }),
      ).toBeVisible();
    }
  });

  test('configuração "Só eu" esconde o contador dos outros', async ({
    page,
  }) => {
    const author = await createConfirmedUser('autor');
    const visitor = await createConfirmedUser('visitante');
    const title = `Post restrito ${author.username}`;
    await createPostViaApi(author, {
      title,
      content: 'Conteúdo do post restrito.',
    });
    await setViewVisibility(author, 'ONLY_AUTHOR');

    await applySession(page, visitor);
    await viewInFeed(page, title);
    // O visitante contou a visualização, mas não vê o número.
    await page.goto('/feed');
    await expect(viewCounter(page, title)).toHaveCount(0);

    // O autor continua vendo o próprio contador.
    await applySession(page, author);
    await page.goto('/feed');
    await expect(viewCounter(page, title)).toHaveAttribute(
      'aria-label',
      /Visualizações: 1\./,
    );
  });

  test('autor libera o contador num post só, pelo painel do post (#853)', async ({
    page,
  }) => {
    const author = await createConfirmedUser('autor');
    const visitor = await createConfirmedUser('visitante');
    const title = `Post liberado ${author.username}`;
    await createPostViaApi(author, {
      title,
      content: 'Conteúdo do post liberado.',
    });
    await setViewVisibility(author, 'ONLY_AUTHOR');

    // Com a conta fechada, o visitante não vê o contador.
    await applySession(page, visitor);
    await page.goto('/feed');
    await expect(postCard(page, title)).toBeVisible();
    await expect(viewCounter(page, title)).toHaveCount(0);

    // O autor abre o painel pelo olhinho do próprio post e mostra
    // o contador só neste post: aplicar é imediato.
    await applySession(page, author);
    await page.goto('/feed');
    const card = postCard(page, title);
    await card.scrollIntoViewIfNeeded();
    await card
      .getByRole('button', {
        name: 'Visibilidade do contador de visualizações',
      })
      .click();
    const panel = page.getByRole('dialog', {
      name: 'Visibilidade das visualizações',
    });
    await expect(
      panel.getByRole('radio', { name: /Seguir o padrão da conta/ }),
    ).toHaveAttribute('aria-checked', 'true');
    await panel.getByRole('radio', { name: /Mostrar neste post/ }).click();
    await expect(panel).toBeHidden();

    // Recarregar persiste: o painel reabre com o estado salvo.
    await page.reload();
    const reloadedCard = postCard(page, title);
    await reloadedCard.scrollIntoViewIfNeeded();
    await reloadedCard
      .getByRole('button', {
        name: 'Visibilidade do contador de visualizações',
      })
      .click();
    await expect(
      panel.getByRole('radio', { name: /Mostrar neste post/ }),
    ).toHaveAttribute('aria-checked', 'true');
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();

    // E o visitante passa a ver o contador neste post.
    await applySession(page, visitor);
    await page.goto('/feed');
    await expect(viewCounter(page, title)).toBeVisible();
  });

  test('busca não conta como visto; abrir o post conta', async ({ page }) => {
    const author = await createConfirmedUser('autor');
    const visitor = await createConfirmedUser('visitante');
    const title = `Post da busca ${author.username}`;
    const postId = await createPostViaApi(author, {
      title,
      content: 'Conteúdo achado pela busca.',
    });
    // Com foto para o clique no título abrir o post também no
    // PC (#1109: sem foto o título nem é botão no desktop, e é a
    // abertura que esta jornada conta como vista).
    await addPhotoToPost(author, postId);

    // O visitante vê o card na busca por alguns segundos: nada conta.
    await applySession(page, visitor);
    await page.goto(`/busca?q=${encodeURIComponent(title)}&type=posts`);
    await expect(postCard(page, title)).toBeVisible();
    await page.waitForTimeout(3_000);

    await applySession(page, author);
    await page.goto('/feed');
    await expect(viewCounter(page, title)).toHaveAttribute(
      'aria-label',
      /Visualizações: 0\./,
    );

    // Abrir o post (detalhe) é o servidor quem conta: vira 1.
    // O clique é no botão do título (nome exato): com foto, a
    // capa também é botão ("Abrir publicação <título>") e o nome
    // parcial casaria com os dois.
    await applySession(page, visitor);
    await page.goto('/feed');
    await postCard(page, title)
      .getByRole('button', { name: title, exact: true })
      .click();
    await expect(page).toHaveURL(/\/post\//);
    await page.waitForTimeout(500);

    await applySession(page, author);
    await page.goto('/feed');
    await expect(viewCounter(page, title)).toHaveAttribute(
      'aria-label',
      /Visualizações: 1\./,
    );
  });
});
