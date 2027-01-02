import { test, expect, type Locator, type Page } from '@playwright/test';
import { PNG } from 'pngjs';

import { API_URL, applySession, createConfirmedUser } from './helpers';

/**
 * Jornada da #1014: o autor ajusta a foto no composer — o
 * enquadramento da aba "No feed" (foco + zoom) e o corte livre da
 * aba "Post aberto" — publica e confere as duas exibições.
 *
 * A stack E2E não serve os bytes das imagens (o stub devolve a URL
 * sem conteúdo), então, como na jornada da #924, o pedido da foto
 * publicada é interceptado e recebe um PNG de verdade (900×1600):
 * é a medida natural que decide moldura e corte no navegador.
 *
 * Decisão de 2027-01-01 (#1020): o ajuste só existe na criação.
 * Na edição as fotos são intocáveis (sem ajustar, editar,
 * adicionar ou remover), e o post aberto mostra o corte salvo em
 * qualquer tela — inclusive no palco de duas colunas do PC
 * (#1109), que antes ignorava o corte e mostrava a foto inteira.
 * A jornada confere os dois lados: o corte aparece no PC e no
 * celular, e a edição não oferece nenhum controle de foto.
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
  test('enquadra no feed, corta no post aberto (PC e celular) e a edição não toca nas fotos @smoke', async ({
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
      .getByLabel(/conteúdo da publicação/i)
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

    // --- Post aberto no PC: o palco mostra o CORTE salvo. ---
    // Antes da correção da #1020 o palco de duas colunas (#1109)
    // ignorava o corte e mostrava a foto inteira; agora a
    // moldura assume o formato do retângulo e só ele aparece,
    // como no detalhe de uma coluna.
    const openDialog = await openPost(page, postId);
    const stageImg = openDialog.locator(`img[src="${imageURL}"]`);
    await expect
      .poll(() => stageImg.evaluate((el: HTMLImageElement) => el.naturalWidth))
      .toBe(PHOTO_WIDTH);
    // A moldura só assume o formato do corte depois que a foto
    // carrega e é medida: espera ela assentar antes de conferir.
    await expect
      .poll(() =>
        stageImg.evaluate((el: HTMLImageElement) => {
          const frame = el.parentElement as HTMLElement | null;
          return frame ? frame.offsetWidth / frame.offsetHeight : 0;
        }),
      )
      // Corte 0.8×0.8 sobre foto 900×1600: (0.8·900)/(0.8·1600).
      .toBeCloseTo(0.5625, 1);
    const stageScale = await stageImg.evaluate((el: HTMLImageElement) => {
      const frame = el.parentElement as HTMLElement | null;
      return frame ? el.offsetWidth / frame.offsetWidth : 0;
    });
    // A imagem rende a 125% da moldura (1/0.8): só o retângulo.
    expect(Math.abs(stageScale - 1.25)).toBeLessThan(0.03);
    await openDialog.getByRole('button', { name: 'Fechar publicação' }).click();
    await expect(openDialog).toBeHidden();

    // --- Post aberto no celular: a mesma moldura do corte. ---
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
    expect(Math.abs(cropMetrics.ratio - 0.5625)).toBeLessThan(0.03);
    expect(Math.abs(cropMetrics.imageScale - 1.25)).toBeLessThan(0.03);

    // --- Editar: nenhum controle de foto existe (#1020). ---
    // A edição muda texto e categorias; as fotos ficam como
    // nasceram. Salvar sem tocar nas fotos não chama nenhuma
    // mutação de imagem e o corte continua o mesmo no back.
    await mobileDialog
      .getByRole('button', { name: /editar publicação/i })
      .click();
    const editDialog = page.getByRole('dialog', {
      name: /editar publicação/i,
    });
    await expect(
      editDialog.getByRole('button', { name: 'Ajustar' }),
    ).toHaveCount(0);
    await expect(
      editDialog.getByRole('button', { name: 'Editar' }),
    ).toHaveCount(0);
    await expect(
      editDialog.getByRole('button', { name: 'Remover imagem anexada' }),
    ).toHaveCount(0);
    await expect(editDialog.locator('input[type="file"]')).toHaveCount(0);
    await editDialog
      .getByLabel(/conteúdo da publicação/i)
      .fill('Texto editado, fotos intocadas (#1020).');
    await editDialog.getByRole('button', { name: /^salvar$/i }).click();
    await expect(editDialog).toBeHidden({ timeout: 15_000 });

    const afterEdit = await postDetail(author.cookieHeader, postId);
    const afterImage = afterEdit.images?.[0] ?? {};
    expect(afterImage.detailCropWidth).toBe(0.8);
    expect(afterImage.detailCropHeight).toBe(0.8);
    expect(afterImage.scale).toBe(2);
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
  test('na criação, arrastar a alça com o dedo, publicar e ver o corte no post aberto @smoke', async ({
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

    // --- Criar o post com a foto alta e abrir o Ajustar. ---
    await page
      .getByRole('button', { name: /criar publicação/i })
      .first()
      .click();
    const composer = page.getByRole('dialog', { name: /criar publicação/i });
    await composer.getByRole('textbox', { name: /^título$/i }).fill(title);
    await composer
      .getByLabel(/conteúdo da publicação/i)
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

    // --- Corte pelos chips: o retângulo passa a existir no
    // rascunho (0.1, 0.1, 0.8, 0.8) para o dedo arrastar. ---
    await composer.getByRole('button', { name: 'Ajustar' }).click();
    const editor = page.getByRole('dialog', { name: 'Ajustar foto' });
    await editor.getByRole('tab', { name: /post aberto/i }).click();
    await editor.getByRole('button', { name: 'Livre' }).click();

    // --- ARRASTAR A ALÇA SE COM O DEDO: nenhum chip, nenhum
    // slider — só o gesto de toque sobre a alça. É o fluxo do
    // relato original da #1020: o navegador roubava o gesto
    // (pointercancel) e o retângulo não se movia. Desde a
    // decisão de 2027-01-01 o editor só existe na criação, e é
    // aqui que o gesto fica coberto. ---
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
    await expect(editor).toBeHidden();

    // --- Publicar: o PATCH do frame carrega o corte arrastado. ---
    const createdResponse = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.endsWith('/posts') &&
        response.request().method() === 'POST',
      { timeout: 30_000 },
    );
    const dragFrame = page.waitForResponse(
      (response) =>
        response.request().method() === 'PATCH' &&
        new URL(response.url()).pathname.endsWith('/frame'),
      { timeout: 30_000 },
    );
    await composer.getByRole('button', { name: /^publicar$/i }).click();
    const created = await createdResponse;
    const postId = (await created.text()).replace(/"/g, '').trim();
    expect(postId).not.toBe('');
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
    await expect(composer).toBeHidden({ timeout: 15_000 });

    // --- Round-trip: o post aberto mostra o corte arrastado. ---
    const detail = await postDetail(author.cookieHeader, postId);
    const imageURL = detail.imageURL;
    if (!imageURL) throw new Error('post publicado ficou sem imageURL');
    await page.route(
      (url) => url.href === imageURL,
      (route) => route.fulfill({ contentType: 'image/png', body: png }),
    );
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
