import { test, expect, type Locator, type Page } from '@playwright/test';
import { PNG } from 'pngjs';

import { API_URL, applySession, createConfirmedUser } from './helpers';

/**
 * Jornada da #1014: o autor ajusta a foto no composer — o
 * enquadramento da aba "No feed" (foco + zoom) e o corte livre da
 * aba "Post aberto" — publica e confere as duas exibições; depois
 * edita, limpa o corte (chip "Original") e o post aberto volta a
 * mostrar a foto inteira.
 *
 * A stack E2E não serve os bytes das imagens (o stub devolve a URL
 * sem conteúdo), então, como na jornada da #924, o pedido da foto
 * publicada é interceptado e recebe um PNG de verdade (900×1600):
 * é a medida natural que decide moldura e corte no navegador.
 *
 * Desde a #1109 o corte vale no detalhe clássico (celular): no
 * PC o post aberto é o palco de duas colunas, que mostra a foto
 * inteira sem aplicar o corte. A jornada confere os dois: o
 * palco ignora o corte salvo e o celular o aplica.
 */

const PHOTO_WIDTH = 900;
const PHOTO_HEIGHT = 1600;

function tallPng(): Buffer {
  const png = new PNG({ width: PHOTO_WIDTH, height: PHOTO_HEIGHT });
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = 40;
    png.data[i + 1] = 80;
    png.data[i + 2] = 220;
    png.data[i + 3] = 255;
  }
  return PNG.sync.write(png);
}

type PostImageDetail = {
  images?: Array<Record<string, unknown>>;
  imageURL?: string;
};

async function postDetail(
  cookieHeader: string,
  postId: string,
): Promise<PostImageDetail> {
  const response = await fetch(`${API_URL}/posts/${postId}`, {
    headers: { Cookie: cookieHeader },
  });
  if (!response.ok) {
    throw new Error(`detalhe do post falhou: ${response.status}`);
  }
  return (await response.json()) as PostImageDetail;
}

test.describe('ajuste da foto no post (#1014)', () => {
  test('enquadra no feed, corta no post aberto, publica, e limpar o corte devolve a foto inteira @smoke', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    const author = await createConfirmedUser('ajuste');
    const png = tallPng();
    const title = `Foto ajustada ${author.username}`;

    await applySession(page, author);
    await page.goto('/feed');

    // --- Criar pelo composer, com a foto alta anexada. ---
    await page
      .getByRole('button', { name: /criar publicação/i })
      .first()
      .click();
    const composer = page.getByRole('dialog', { name: /criar publicação/i });
    await composer.getByRole('textbox', { name: /^título$/i }).fill(title);
    await composer
      .getByRole('textbox', { name: /conteúdo da publicação/i })
      .fill('Publicação da jornada do ajuste da foto (#1014).');
    await composer.locator('input[type="file"]').setInputFiles({
      name: 'alta.png',
      mimeType: 'image/png',
      buffer: png,
    });
    // Anexar abre o editor (#1041): o "Avançar" joga a(s)
    // foto(s) na galeria do composer.
    const attachEditor = page.getByRole('dialog', { name: 'Editar fotos' });
    await attachEditor.getByRole('button', { name: 'Avançar' }).click();
    await expect(attachEditor).toBeHidden();
    await expect(composer.getByText('1 foto')).toBeVisible({
      timeout: 10_000,
    });

    // --- Ajustar: zoom 2× no feed; corte livre no post aberto. ---
    await composer.getByRole('button', { name: 'Ajustar' }).click();
    const editor = page.getByRole('dialog', { name: 'Ajustar foto' });
    await editor.getByLabel('Zoom').fill('2');
    await editor.getByRole('tab', { name: /post aberto/i }).click();
    await editor.getByRole('button', { name: 'Livre' }).click();
    await editor.getByRole('button', { name: 'Pronto' }).click();
    await expect(editor).toBeHidden();

    // --- Publicar: o PATCH do frame sai depois do upload. ---
    const createdResponse = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.endsWith('/posts') &&
        response.request().method() === 'POST',
      { timeout: 30_000 },
    );
    const frameResponse = page.waitForResponse(
      (response) =>
        response.request().method() === 'PATCH' &&
        new URL(response.url()).pathname.endsWith('/frame'),
      { timeout: 30_000 },
    );
    await composer.getByRole('button', { name: /^publicar$/i }).click();
    const created = await createdResponse;
    const postId = (await created.text()).replace(/"/g, '').trim();
    expect(postId).not.toBe('');
    expect((await frameResponse).status()).toBe(200);
    await expect(composer).toBeHidden({ timeout: 15_000 });

    // O ajuste persistiu no back, nas faixas combinadas.
    const detail = await postDetail(author.cookieHeader, postId);
    const image = detail.images?.[0] ?? {};
    expect(image.scale).toBe(2);
    expect(image.detailCropWidth).toBe(0.8);
    expect(image.detailCropHeight).toBe(0.8);
    const imageURL = detail.imageURL;
    if (!imageURL) throw new Error('post publicado ficou sem imageURL');

    // A foto publicada passa a servir os bytes reais.
    await page.route(
      (url) => url.href === imageURL,
      (route) => route.fulfill({ contentType: 'image/png', body: png }),
    );

    // --- Feed: o zoom salvo aparece no estilo da capa. ---
    await page.goto('/feed');
    const feedImg = page.locator(`img[src="${imageURL}"]`);
    await feedImg.scrollIntoViewIfNeeded();
    await expect
      .poll(() => feedImg.evaluate((el: HTMLImageElement) => el.naturalWidth))
      .toBe(PHOTO_WIDTH);
    const feedTransform = await feedImg.evaluate(
      (el) => getComputedStyle(el).transform,
    );
    expect(feedTransform).toBe('matrix(2, 0, 0, 2, 0, 0)');

    // --- Post aberto no PC: o palco mostra a foto INTEIRA. ---
    // No layout de duas colunas (#1109) o corte salvo não se
    // aplica: a moldura do palco assume a proporção natural da
    // foto e a imagem rende a 100% dela. O corte é do detalhe
    // clássico — conferido no celular, logo abaixo.
    const openDialog = await openPost(page, postId);
    const stageImg = openDialog.locator(`img[src="${imageURL}"]`);
    await expect
      .poll(() => stageImg.evaluate((el: HTMLImageElement) => el.naturalWidth))
      .toBe(PHOTO_WIDTH);
    // A moldura só assume a proporção natural depois que a foto
    // carrega e é medida: espera ela assentar antes de conferir.
    await expect
      .poll(() =>
        stageImg.evaluate((el: HTMLImageElement) => {
          const frame = el.parentElement as HTMLElement | null;
          return frame ? frame.offsetWidth / frame.offsetHeight : 0;
        }),
      )
      .toBeCloseTo(PHOTO_WIDTH / PHOTO_HEIGHT, 1);
    const stageScale = await stageImg.evaluate((el: HTMLImageElement) => {
      const frame = el.parentElement as HTMLElement | null;
      return frame ? el.offsetWidth / frame.offsetWidth : 0;
    });
    // Inteira: 100% da moldura, não os 125% (1/0.8) do corte.
    expect(Math.abs(stageScale - 1)).toBeLessThan(0.03);
    await openDialog.getByRole('button', { name: 'Fechar publicação' }).click();
    await expect(openDialog).toBeHidden();

    // --- Post aberto no celular: a moldura assume o formato do
    // corte (#1014 no detalhe clássico, que a #1109 não tocou). ---
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileDialog = await openPost(page, postId);
    const detailImg = mobileDialog.locator(`img[src="${imageURL}"]`);
    await expect
      .poll(() => detailImg.evaluate((el: HTMLImageElement) => el.naturalWidth))
      .toBe(PHOTO_WIDTH);
    const cropMetrics = await detailImg.evaluate((el: HTMLImageElement) => {
      const frame = el.parentElement as HTMLElement | null;
      if (!frame) return null;
      return {
        ratio: frame.offsetWidth / frame.offsetHeight,
        imageScale: el.offsetWidth / frame.offsetWidth,
      };
    });
    if (!cropMetrics) throw new Error('capa do post aberto sem moldura');
    // Corte 0.8×0.8 sobre foto 900×1600: formato (0.8·900)/(0.8·1600).
    expect(Math.abs(cropMetrics.ratio - 0.5625)).toBeLessThan(0.03);
    // A imagem rende a 125% da moldura (1/0.8): só o retângulo aparece.
    expect(Math.abs(cropMetrics.imageScale - 1.25)).toBeLessThan(0.03);

    // --- Editar e limpar o corte: o post aberto volta à foto inteira. ---
    await mobileDialog
      .getByRole('button', { name: /editar publicação/i })
      .click();
    const editDialog = page.getByRole('dialog', {
      name: /editar publicação/i,
    });
    await editDialog.getByRole('button', { name: 'Ajustar' }).click();
    const editEditor = page.getByRole('dialog', { name: 'Ajustar foto' });
    await editEditor.getByRole('tab', { name: /post aberto/i }).click();
    await editEditor.getByRole('button', { name: 'Original' }).click();
    await editEditor.getByRole('button', { name: 'Pronto' }).click();
    const clearResponse = page.waitForResponse(
      (response) =>
        response.request().method() === 'PATCH' &&
        new URL(response.url()).pathname.endsWith('/frame'),
      { timeout: 30_000 },
    );
    await editDialog.getByRole('button', { name: /^salvar$/i }).click();
    expect((await clearResponse).status()).toBe(200);

    const cleared = await postDetail(author.cookieHeader, postId);
    const clearedImage = cleared.images?.[0] ?? {};
    expect(clearedImage.detailCropWidth).toBeUndefined();
    // O enquadramento do feed não foi tocado pela limpeza do corte.
    expect(clearedImage.scale).toBe(2);

    const reopened = await openPost(page, postId);
    const wholeImg = reopened.locator(`img[src="${imageURL}"]`);
    await expect
      .poll(() => wholeImg.evaluate((el: HTMLImageElement) => el.naturalWidth))
      .toBe(PHOTO_WIDTH);
    // Foto inteira de volta (#709): sem a moldura do corte, a foto
    // sai em `contain` na largura cheia da coluna, com o teto de
    // 85vh — aparece toda, sem recorte nem deformação. Quem
    // guarda a proporção natural é o CONTEÚDO renderizado dentro
    // da caixa do elemento (a caixa, não — exigir a proporção da
    // foto da caixa era o erro da asserção anterior, porque o
    // teto de 85vh pode achatá-la, como o detalhe faz desde a
    // #784). As medidas abaixo são relativas à viewport atual.
    const whole = await wholeImg.evaluate((el: HTMLImageElement) => {
      const box = el.getBoundingClientRect();
      const scale = Math.min(
        box.width / el.naturalWidth,
        box.height / el.naturalHeight,
      );
      return {
        objectFit: getComputedStyle(el).objectFit,
        parentAspect: el.parentElement?.style.aspectRatio ?? null,
        boxHeight: box.height,
        cap: window.innerHeight * 0.85,
        contentWidth: el.naturalWidth * scale,
        contentHeight: el.naturalHeight * scale,
      };
    });
    // Sem moldura de corte em volta da foto (o pai volta a ser a
    // capa, sem o aspect-ratio inline do retângulo).
    expect(whole.parentAspect).toBe('');
    // Inteira e sem deformar: contain — nunca cover nem fill.
    expect(whole.objectFit).toBe('contain');
    // O teto de 85vh é respeitado — e alcançado pelo conteúdo: a
    // foto sai tão grande quanto as regras permitem, sem encolher
    // à toa nem estourar o teto.
    expect(whole.boxHeight).toBeLessThanOrEqual(whole.cap + 1);
    expect(Math.abs(whole.contentHeight - whole.boxHeight)).toBeLessThan(2);
    // O conteúdo renderizado guarda a proporção natural 900×1600.
    expect(
      Math.abs(
        whole.contentHeight / whole.contentWidth - PHOTO_HEIGHT / PHOTO_WIDTH,
      ),
    ).toBeLessThan(0.05);

    // --- Editar de novo e APLICAR um corte: o post aberto reflete
    // o corte novo (#1020). A jornada só exercitava limpar o corte
    // na edição; aplicar um corte num post existente — o fluxo que
    // o autor relatou não refletir — fica coberto aqui. ---
    await reopened.getByRole('button', { name: /editar publicação/i }).click();
    const editDialog2 = page.getByRole('dialog', {
      name: /editar publicação/i,
    });
    await editDialog2.getByRole('button', { name: 'Ajustar' }).click();
    const editEditor2 = page.getByRole('dialog', { name: 'Ajustar foto' });
    await editEditor2.getByRole('tab', { name: /post aberto/i }).click();
    await editEditor2.getByRole('button', { name: 'Livre' }).click();
    await editEditor2.getByRole('button', { name: 'Pronto' }).click();
    const applyResponse = page.waitForResponse(
      (response) =>
        response.request().method() === 'PATCH' &&
        new URL(response.url()).pathname.endsWith('/frame'),
      { timeout: 30_000 },
    );
    await editDialog2.getByRole('button', { name: /^salvar$/i }).click();
    expect((await applyResponse).status()).toBe(200);

    const reapplied = await postDetail(author.cookieHeader, postId);
    const reappliedImage = reapplied.images?.[0] ?? {};
    expect(reappliedImage.detailCropWidth).toBe(0.8);
    expect(reappliedImage.detailCropHeight).toBe(0.8);

    const reopened2 = await openPost(page, postId);
    const croppedImg = reopened2.locator(`img[src="${imageURL}"]`);
    await expect
      .poll(() =>
        croppedImg.evaluate((el: HTMLImageElement) => el.naturalWidth),
      )
      .toBe(PHOTO_WIDTH);
    const reappliedMetrics = await croppedImg.evaluate(
      (el: HTMLImageElement) => {
        const frame = el.parentElement as HTMLElement | null;
        if (!frame) return null;
        return {
          ratio: frame.offsetWidth / frame.offsetHeight,
          imageScale: el.offsetWidth / frame.offsetWidth,
        };
      },
    );
    if (!reappliedMetrics) throw new Error('capa do post aberto sem moldura');
    expect(Math.abs(reappliedMetrics.ratio - 0.5625)).toBeLessThan(0.03);
    expect(Math.abs(reappliedMetrics.imageScale - 1.25)).toBeLessThan(0.03);
  });
});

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

async function openPost(page: Page, id: string) {
  await page.goto(`/post/${id}`);
  const dialog = detailScope(page);
  await expect(dialog).toBeVisible({ timeout: 15_000 });
  return dialog;
}

/**
 * Arrasta o dedo de um ponto a outro com eventos de toque de
 * verdade (protocolo do navegador, via CDP): `page.touchscreen`
 * só sabe tocar, não arrastar. É a sequência que o aparelho
 * entrega — touchstart, touchmove em passos, touchend — sem
 * passar pelo fluxo de ponteiro que o Safari cancela (#1020).
 */
async function touchDrag(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  const session = await page.context().newCDPSession(page);
  const steps = 6;
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: from.x, y: from.y, id: 1 }],
  });
  for (let step = 1; step <= steps; step += 1) {
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [
        {
          x: from.x + ((to.x - from.x) * step) / steps,
          y: from.y + ((to.y - from.y) * step) / steps,
          id: 1,
        },
      ],
    });
  }
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
  await session.detach();
}

test.describe('ajuste da foto com o dedo (#1020)', () => {
  test('editar post existente, arrastar a alça com o dedo, salvar e ver o corte novo no post aberto @smoke', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'mobile-chromium',
      'o gesto de toque é do celular (projeto Pixel 7, hasTouch)',
    );
    test.setTimeout(180_000);
    const author = await createConfirmedUser('dedo');
    const png = tallPng();
    const title = `Foto do dedo ${author.username}`;

    await applySession(page, author);
    await page.goto('/feed');

    // --- Criar e publicar o post com a foto alta. ---
    await page
      .getByRole('button', { name: /criar publicação/i })
      .first()
      .click();
    const composer = page.getByRole('dialog', { name: /criar publicação/i });
    await composer.getByRole('textbox', { name: /^título$/i }).fill(title);
    await composer
      .getByRole('textbox', { name: /conteúdo da publicação/i })
      .fill('Publicação da jornada do dedo no editor (#1020).');
    await composer.locator('input[type="file"]').setInputFiles({
      name: 'alta.png',
      mimeType: 'image/png',
      buffer: png,
    });
    // Anexar abre o editor (#1041): o "Avançar" joga a(s)
    // foto(s) na galeria do composer.
    const attachEditor = page.getByRole('dialog', { name: 'Editar fotos' });
    await attachEditor.getByRole('button', { name: 'Avançar' }).click();
    await expect(attachEditor).toBeHidden();
    await expect(composer.getByText('1 foto')).toBeVisible({
      timeout: 10_000,
    });
    const createdResponse = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.endsWith('/posts') &&
        response.request().method() === 'POST',
      { timeout: 30_000 },
    );
    await composer.getByRole('button', { name: /^publicar$/i }).click();
    const created = await createdResponse;
    const postId = (await created.text()).replace(/"/g, '').trim();
    expect(postId).not.toBe('');
    await expect(composer).toBeHidden({ timeout: 15_000 });

    const detail = await postDetail(author.cookieHeader, postId);
    const imageURL = detail.imageURL;
    if (!imageURL) throw new Error('post publicado ficou sem imageURL');
    await page.route(
      (url) => url.href === imageURL,
      (route) => route.fulfill({ contentType: 'image/png', body: png }),
    );

    // --- Primeiro corte, pelos chips: o retângulo passa a existir
    // salvo (0.1, 0.1, 0.8, 0.8) para a edição seguinte arrastar. ---
    const firstOpen = await openPost(page, postId);
    await firstOpen.getByRole('button', { name: /editar publicação/i }).click();
    const firstEdit = page.getByRole('dialog', { name: /editar publicação/i });
    await firstEdit.getByRole('button', { name: 'Ajustar' }).click();
    const firstEditor = page.getByRole('dialog', { name: 'Ajustar foto' });
    await firstEditor.getByRole('tab', { name: /post aberto/i }).click();
    await firstEditor.getByRole('button', { name: 'Livre' }).click();
    await firstEditor.getByRole('button', { name: 'Pronto' }).click();
    const firstFrame = page.waitForResponse(
      (response) =>
        response.request().method() === 'PATCH' &&
        new URL(response.url()).pathname.endsWith('/frame'),
      { timeout: 30_000 },
    );
    await firstEdit.getByRole('button', { name: /^salvar$/i }).click();
    expect((await firstFrame).status()).toBe(200);

    // --- Editar de novo e ARRASTAR A ALÇA SE COM O DEDO: nenhum
    // chip, nenhum slider — só o gesto de toque sobre a alça. É o
    // fluxo exato do relato: antes da correção o navegador roubava
    // o gesto (pointercancel) e o retângulo não se movia. ---
    const secondOpen = await openPost(page, postId);
    await secondOpen
      .getByRole('button', { name: /editar publicação/i })
      .click();
    const secondEdit = page.getByRole('dialog', {
      name: /editar publicação/i,
    });
    await secondEdit.getByRole('button', { name: 'Ajustar' }).click();
    const editor = page.getByRole('dialog', { name: 'Ajustar foto' });
    await editor.getByRole('tab', { name: /post aberto/i }).click();
    // A alça é um span sem nome acessível: o data-corner é a âncora
    // que o próprio editor marca nela.
    const handle = editor.locator('[data-corner="se"]');
    await expect(handle).toBeVisible();
    const handleBox = await handle.boundingBox();
    const stageBox = await editor.locator('img').boundingBox();
    if (!handleBox || !stageBox)
      throw new Error('editor sem geometria para o arrasto');
    const corner = {
      x: handleBox.x + handleBox.width / 2,
      y: handleBox.y + handleBox.height / 2,
    };
    // Arrasta a alça 20% da largura do palco para a esquerda: a
    // largura do corte vai de 0.8 para 0.6; a altura não muda.
    await touchDrag(page, corner, {
      x: corner.x - stageBox.width * 0.2,
      y: corner.y,
    });
    await editor.getByRole('button', { name: 'Pronto' }).click();

    const dragFrame = page.waitForResponse(
      (response) =>
        response.request().method() === 'PATCH' &&
        new URL(response.url()).pathname.endsWith('/frame'),
      { timeout: 30_000 },
    );
    await secondEdit.getByRole('button', { name: /^salvar$/i }).click();
    const dragResponse = await dragFrame;
    expect(dragResponse.status()).toBe(200);
    const payload = dragResponse.request().postDataJSON() as {
      detailCrop?: { x: number; y: number; width: number; height: number };
    };
    if (!payload.detailCrop)
      throw new Error('PATCH do frame sem o corte arrastado');
    expect(payload.detailCrop.x).toBeCloseTo(0.1, 1);
    expect(payload.detailCrop.y).toBeCloseTo(0.1, 1);
    expect(payload.detailCrop.width).toBeCloseTo(0.6, 1);
    expect(payload.detailCrop.height).toBeCloseTo(0.8, 1);

    // --- Round-trip: o post aberto mostra o corte arrastado. ---
    const reopened = await openPost(page, postId);
    const croppedImg = reopened.locator(`img[src="${imageURL}"]`);
    await expect
      .poll(() =>
        croppedImg.evaluate((el: HTMLImageElement) => el.naturalWidth),
      )
      .toBe(PHOTO_WIDTH);
    const metrics = await croppedImg.evaluate((el: HTMLImageElement) => {
      const frame = el.parentElement as HTMLElement | null;
      if (!frame) return null;
      return {
        ratio: frame.offsetWidth / frame.offsetHeight,
        imageScale: el.offsetWidth / frame.offsetWidth,
      };
    });
    if (!metrics) throw new Error('capa do post aberto sem moldura');
    // Corte 0.6×0.8 sobre foto 900×1600: formato (0.6·900)/(0.8·1600).
    expect(Math.abs(metrics.ratio - 0.421875)).toBeLessThan(0.03);
    // A imagem rende a 1/0.6 da moldura: só o retângulo aparece.
    expect(Math.abs(metrics.imageScale - 1 / 0.6)).toBeLessThan(0.03);
  });
});
