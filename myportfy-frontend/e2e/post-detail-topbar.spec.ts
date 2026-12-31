import { test, expect, type Locator, type Page } from '@playwright/test';
import {
  API_URL,
  applySession,
  createConfirmedUser,
  createPostViaApi,
  solidPng,
  type E2eUser,
} from './helpers';

/**
 * Jornada da #1037: o post aberto ganha enquadre próprio — no
 * celular, top bar com seta de voltar e "Publicação"; no desktop,
 * X simples no canto do cartão; as bolinhas do carrossel descem
 * para abaixo da foto no detalhe (no feed, seguem sobre a foto).
 *
 * Atualização da #1109: no PC o post com foto abre no modal de
 * duas colunas — o X segue no canto (agora o da coluna) e as
 * bolinhas voltam para DENTRO da foto, no estilo do feed.
 *
 * Atualização da #1148 (decisão do João de 2026-12-29): as
 * bolinhas dentro da foto valem também no detalhe do celular —
 * a variante abaixo da foto da #1037 não existe mais em nenhum
 * lugar. O caso das bolinhas confere os três lugares (palco do
 * PC, feed e detalhe do celular), sempre com a bolinha contida
 * na caixa da foto.
 *
 * Emenda da #1108 (só o celular): a top bar é colada no topo e
 * nas laterais da tela, sem padding, com 46px de altura total e
 * a divisória fina logo abaixo — o caso de celular confere essa
 * geometria pela caixa da barra.
 */

async function addPhoto(user: E2eUser, postId: string, name: string) {
  const form = new FormData();
  form.append(
    'file',
    new Blob([new Uint8Array(solidPng())], { type: 'image/png' }),
    name,
  );
  const response = await fetch(`${API_URL}/posts/${postId}/images`, {
    method: 'POST',
    headers: { Cookie: user.cookieHeader },
    body: form,
  });
  if (!response.ok) {
    throw new Error(
      `upload de ${name} falhou: ${response.status} ${await response.text()}`,
    );
  }
}

async function openPost(page: Page, id: string) {
  await page.goto(`/post/${id}`);
  const dialog = page.getByRole('dialog', { name: /publicação/i });
  await expect(dialog).toBeVisible();
  return dialog;
}

/**
 * Caixa da top bar do celular (#1108): a barra é o avô do botão
 * Voltar (botão → bloco lateral → barra). Devolve também a
 * espessura da divisória (a borda de baixo da própria barra).
 */
async function topBarBox(dialog: Locator) {
  const back = dialog.getByRole('button', { name: 'Voltar' });
  return back.evaluate((el) => {
    const bar = el.parentElement?.parentElement;
    if (!bar) return null;
    const r = bar.getBoundingClientRect();
    return {
      x: r.x,
      y: r.y,
      width: r.width,
      height: r.height,
      borderBottomWidth: getComputedStyle(bar).borderBottomWidth,
    };
  });
}

/** A foto do carrossel é a maior imagem do contêiner (o avatar é pequeno). */
async function largestImageBox(scope: Locator) {
  const images = scope.locator('img');
  const count = await images.count();
  let best: { y: number; height: number } | null = null;
  let bestArea = 0;
  for (let i = 0; i < count; i++) {
    const box = await images.nth(i).boundingBox();
    if (box && box.width * box.height > bestArea) {
      bestArea = box.width * box.height;
      best = { y: box.y, height: box.height };
    }
  }
  return best;
}

test.describe('post aberto — top bar e bolinhas (#1037)', () => {
  test('celular: a barra aparece com seta e título, e o Voltar fecha @smoke', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const author = await createConfirmedUser('autor');
    const postId = await createPostViaApi(author, {
      title: `Detalhe celular ${author.username}`,
      content: 'Post da jornada da top bar no celular.',
    });
    await applySession(page, author);
    // #1156: no celular o post aberto é uma PÁGINA (quem rola é a
    // janela), não um diálogo — a jornada ancora no Voltar.
    await page.goto(`/post/${postId}`);
    const back = page.getByRole('button', { name: 'Voltar' });
    await expect(back).toBeVisible();
    await expect(page.getByRole('dialog', { name: /publicação/i })).toHaveCount(
      0,
    );

    await expect(page.getByText('Publicação', { exact: true })).toBeVisible();
    // O X do desktop não aparece no celular.
    await expect(
      page.getByRole('button', { name: 'Fechar publicação' }),
    ).toBeHidden();

    // Geometria da emenda #1108: a barra é colada nas laterais da
    // tela, sem padding, com 46px de altura total e a divisória
    // fina de 1px logo abaixo dela, encostada no conteúdo. Na
    // página da #1156 ela abre logo abaixo da navbar do app, que
    // segue visível com o post aberto, como em qualquer página.
    const bar = await topBarBox(page.locator('body'));
    if (!bar) {
      throw new Error('barra do celular sem caixa');
    }
    expect(Math.abs(bar.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(bar.x + bar.width - 390)).toBeLessThanOrEqual(1);
    expect(Math.round(bar.height)).toBe(46);
    expect(bar.borderBottomWidth).toBe('1px');
    const headerBox = await page
      .locator('header:visible')
      .first()
      .boundingBox();
    if (!headerBox) {
      throw new Error('navbar do app sem caixa');
    }
    expect(
      Math.abs(bar.y - (headerBox.y + headerBox.height)),
    ).toBeLessThanOrEqual(2);
    const article = page.locator('article').first();
    await expect(article).toBeVisible();
    const articleBox = await article.boundingBox();
    if (!articleBox) {
      throw new Error('conteúdo do post sem caixa');
    }
    expect(articleBox.y).toBeGreaterThanOrEqual(bar.y + bar.height - 1);

    await back.click();
    await expect(page).toHaveURL(/\/feed/);
    await expect(article).toBeHidden();
  });

  test('desktop: sem barra, o X simples no canto fecha @smoke', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const author = await createConfirmedUser('autor');
    const postId = await createPostViaApi(author, {
      title: `Detalhe desktop ${author.username}`,
      content: 'Post da jornada da top bar no desktop.',
    });
    // Com foto: no PC o post aberto é o modal de duas colunas
    // (#1109) e post sem foto nem abre no desktop. O X do canto
    // e a ausência da barra são os mesmos da #1037.
    await addPhoto(author, postId, 'foto.png');
    await applySession(page, author);
    const dialog = await openPost(page, postId);

    await expect(
      dialog.getByRole('button', { name: 'Fechar publicação' }),
    ).toBeVisible();
    // A barra é só do celular: a seta não aparece no desktop.
    await expect(dialog.getByRole('button', { name: 'Voltar' })).toBeHidden();

    await dialog.getByRole('button', { name: 'Fechar publicação' }).click();
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/\/feed/);
  });

  test('bolinhas dentro da foto no PC, no feed e no celular (#1148) @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('autor');
    const title = `Galeria detalhe ${author.username}`;
    const postId = await createPostViaApi(author, {
      title,
      content: 'Duas fotos para as bolinhas do carrossel.',
    });
    await addPhoto(author, postId, 'um.png');
    await addPhoto(author, postId, 'dois.png');
    await applySession(page, author);

    // Detalhe no PC (#1109): no palco, a bolinha fica DENTRO da
    // foto, no estilo do feed — a caixa dela está contida na
    // caixa da foto.
    await page.setViewportSize({ width: 1440, height: 900 });
    const dialog = await openPost(page, postId);
    const detailDot = dialog.getByRole('button', { name: 'Foto 1' });
    await expect(detailDot).toBeVisible();
    const detailImgBox = await largestImageBox(dialog);
    const detailDotBox = await detailDot.boundingBox();
    if (!detailImgBox || !detailDotBox) {
      throw new Error('foto ou bolinha do detalhe sem caixa');
    }
    expect(detailDotBox.y).toBeGreaterThanOrEqual(detailImgBox.y);
    expect(detailDotBox.y + detailDotBox.height).toBeLessThanOrEqual(
      detailImgBox.y + detailImgBox.height + 2,
    );
    await dialog.getByRole('button', { name: 'Fechar publicação' }).click();
    await expect(dialog).toBeHidden();

    // Feed: a bolinha segue sobre a foto, dentro da moldura.
    await page.goto('/feed');
    const card = page.locator('article').filter({ hasText: title }).first();
    await expect(card).toBeVisible({ timeout: 20_000 });
    const feedDot = card.getByRole('button', { name: 'Foto 1' });
    await expect(feedDot).toBeVisible();
    const feedImgBox = await largestImageBox(card);
    const feedDotBox = await feedDot.boundingBox();
    if (!feedImgBox || !feedDotBox) {
      throw new Error('foto ou bolinha do feed sem caixa');
    }
    expect(feedDotBox.y).toBeGreaterThanOrEqual(feedImgBox.y);
    expect(feedDotBox.y + feedDotBox.height).toBeLessThanOrEqual(
      feedImgBox.y + feedImgBox.height + 2,
    );

    // Detalhe no celular (#1148): a bolinha também fica DENTRO
    // da foto, no estilo do feed — a caixa dela está contida na
    // caixa da foto, como no PC e no feed.
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileDialog = await openPost(page, postId);
    const mobileDot = mobileDialog.getByRole('button', { name: 'Foto 1' });
    await expect(mobileDot).toBeVisible();
    const mobileImgBox = await largestImageBox(mobileDialog);
    const mobileDotBox = await mobileDot.boundingBox();
    if (!mobileImgBox || !mobileDotBox) {
      throw new Error('foto ou bolinha do celular sem caixa');
    }
    expect(mobileDotBox.y).toBeGreaterThanOrEqual(mobileImgBox.y);
    expect(mobileDotBox.y + mobileDotBox.height).toBeLessThanOrEqual(
      mobileImgBox.y + mobileImgBox.height + 2,
    );
    await mobileDialog.getByRole('button', { name: 'Voltar' }).click();
    await expect(mobileDialog).toBeHidden();
  });
});
