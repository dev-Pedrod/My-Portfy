import { test, expect, type Locator, type Page } from '@playwright/test';
import { PNG } from 'pngjs';
import {
  API_URL,
  applySession,
  createConfirmedUser,
  createPostViaApi,
  type E2eUser,
} from './helpers';

/**
 * Regressão da #924: no DESKTOP, a foto larga exibida inteira
 * (ramo contain da #857) ficava na moldura quadrada 1:1 — com a
 * coluna de ~622px, uma 16:9 de ~350px deixava ~136px de faixa
 * em cima e embaixo. A moldura passou a abraçar a proporção da
 * foto acima de 821px (altura = largura × altura/largura, teto
 * de 85vh); quadrada e retrato em cover seguem no quadrado.
 *
 * Generalização da #1040: o abraço vale em TODAS as telas — o
 * quadrado é só o tamanho máximo da moldura. No celular a foto
 * larga também sai do quadrado (a jornada do celular abaixo é
 * a regressão da #1040; antes ela afirmava o quadrado, pela
 * ordem da época da #924). O retrato que cabe (4:5) abraça
 * pela altura do quadrado: no PC, moldura mais estreita e
 * centrada; no celular, largura toda com a altura pela
 * proporção (#1176 — o estreitamento no celular perdia a
 * centragem para o shorthand de margem do full-bleed e a
 * moldura colava na esquerda, com a faixa toda à direita).
 * Carrossel em que todas cabem: moldura única na altura da
 * foto que mais precisa.
 *
 * A stack E2E não serve os bytes das imagens (o stub devolve a
 * URL sem conteúdo), então a jornada intercepta o pedido de cada
 * foto e entrega um PNG de verdade, com as dimensões do caso —
 * é a medida das dimensões naturais que decide o encaixe e a
 * moldura, como no navegador do usuário.
 */

type PhotoCase = {
  key: string;
  title: string;
  width: number;
  height: number;
  rgb: [number, number, number];
  imageURL: string;
  png: Buffer;
};

function sizedPng(
  width: number,
  height: number,
  [red, green, blue]: [number, number, number],
): Buffer {
  const png = new PNG({ width, height });
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = red;
    png.data[i + 1] = green;
    png.data[i + 2] = blue;
    png.data[i + 3] = 255;
  }
  return PNG.sync.write(png);
}

const PHOTOS: Array<Omit<PhotoCase, 'imageURL' | 'png'>> = [
  {
    key: 'larga',
    title: 'Foto larga da moldura',
    width: 1600,
    height: 900,
    rgb: [220, 40, 40],
  },
  {
    key: 'quadrada',
    title: 'Foto quadrada da moldura',
    width: 1000,
    height: 1000,
    rgb: [40, 180, 80],
  },
  {
    key: 'alta',
    title: 'Foto alta da moldura',
    width: 900,
    height: 1600,
    rgb: [40, 80, 220],
  },
  {
    key: 'retrato45',
    title: 'Foto quatro por cinco da moldura',
    width: 800,
    height: 1000,
    rgb: [230, 180, 40],
  },
];

test.describe('moldura da foto do feed (#924/#1040)', () => {
  let author: E2eUser;
  const cases: PhotoCase[] = [];

  test.beforeAll(async () => {
    test.setTimeout(180_000);
    author = await createConfirmedUser('moldura');
    for (const photo of PHOTOS) {
      const png = sizedPng(photo.width, photo.height, photo.rgb);
      const publicId = await createPostViaApi(author, {
        title: `${photo.title} ${author.username}`,
        content: 'Publicação da jornada da moldura desktop (#924).',
      });
      const form = new FormData();
      form.append(
        'file',
        new Blob([new Uint8Array(png)], { type: 'image/png' }),
        'foto.png',
      );
      const upload = await fetch(`${API_URL}/posts/${publicId}/images`, {
        method: 'POST',
        headers: { Cookie: author.cookieHeader },
        body: form,
      });
      if (!upload.ok) {
        throw new Error(`upload da foto ${photo.key} falhou: ${upload.status}`);
      }
      const detail = await fetch(`${API_URL}/posts/${publicId}`, {
        headers: { Cookie: author.cookieHeader },
      });
      const created = (await detail.json()) as { imageURL?: string };
      if (!created.imageURL) {
        throw new Error(`post ${photo.key} ficou sem imageURL`);
      }
      cases.push({ ...photo, imageURL: created.imageURL, png });
    }
  });

  /** Intercepta as fotos e entrega os bytes reais de cada caso. */
  async function serveRealPhotos(page: Page) {
    for (const photo of cases) {
      await page.route(
        (url) => url.href === photo.imageURL,
        (route) => route.fulfill({ contentType: 'image/png', body: photo.png }),
      );
    }
  }

  /** Rola o feed até a capa do caso montar e a foto carregar. */
  async function revealCover(page: Page, photo: PhotoCase): Promise<Locator> {
    const img = page.locator(`img[src="${photo.imageURL}"]`);
    for (let attempt = 0; attempt < 30; attempt += 1) {
      if ((await img.count()) > 0) {
        await img.scrollIntoViewIfNeeded();
        await expect
          .poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth))
          .toBe(photo.width);
        return img;
      }
      await page.evaluate(() => window.scrollBy(0, 600));
      await page.waitForTimeout(150);
    }
    throw new Error(`capa do caso ${photo.key} não montou no feed`);
  }

  async function measure(
    page: Page,
    photo: PhotoCase,
  ): Promise<{ width: number; height: number; fit: string }> {
    const img = await revealCover(page, photo);
    const fit = await img.evaluate((el) => getComputedStyle(el).objectFit);
    const box = await img.boundingBox();
    if (!box) throw new Error(`capa do caso ${photo.key} sem caixa`);
    return { width: box.width, height: box.height, fit };
  }

  function byKey(key: string): PhotoCase {
    const found = cases.find((photo) => photo.key === key);
    if (!found) throw new Error(`caso ${key} não criado`);
    return found;
  }

  test('desktop: a foto larga sai do quadrado e a moldura abraça a proporção; quadrada e alta seguem no quadrado @smoke', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await applySession(page, author);
    await serveRealPhotos(page);
    await page.goto('/feed');

    const larga = await measure(page, byKey('larga'));
    expect(larga.fit).toBe('contain');
    // Sem a correção a altura seria a largura (quadrado 1:1).
    expect(
      Math.abs(larga.height - (larga.width * 900) / 1600),
    ).toBeLessThanOrEqual(3);

    const quadrada = await measure(page, byKey('quadrada'));
    expect(quadrada.fit).toBe('contain');
    expect(Math.abs(quadrada.height - quadrada.width)).toBeLessThanOrEqual(2);

    const alta = await measure(page, byKey('alta'));
    expect(alta.fit).toBe('cover');
    expect(Math.abs(alta.height - alta.width)).toBeLessThanOrEqual(2);
  });

  test('desktop baixo: a foto 4:5 abraça até o teto de 85vh e contém o resto @smoke', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1440, height: 500 });
    await applySession(page, author);
    await serveRealPhotos(page);
    await page.goto('/feed');

    const retrato = await measure(page, byKey('retrato45'));
    expect(retrato.fit).toBe('contain');
    // Altura natural seria largura × 1,25 — bem acima do teto.
    expect(retrato.height).toBeLessThan(retrato.width);
    expect(Math.abs(retrato.height - 0.85 * 500)).toBeLessThanOrEqual(2);
  });

  test('celular: a foto larga sai do quadrado e a moldura abraça a proporção (#1040) @smoke', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await applySession(page, author);
    await serveRealPhotos(page);
    await page.goto('/feed');

    const larga = await measure(page, byKey('larga'));
    expect(larga.fit).toBe('contain');
    // Regressão da #1040: sem o abraço no celular, a altura
    // seria a largura (quadrado 1:1, com as faixas do relato).
    expect(
      Math.abs(larga.height - (larga.width * 900) / 1600),
    ).toBeLessThanOrEqual(3);

    const quadrada = await measure(page, byKey('quadrada'));
    expect(quadrada.fit).toBe('contain');
    expect(Math.abs(quadrada.height - quadrada.width)).toBeLessThanOrEqual(2);

    const alta = await measure(page, byKey('alta'));
    expect(alta.fit).toBe('cover');
    expect(Math.abs(alta.height - alta.width)).toBeLessThanOrEqual(2);
  });

  test('celular: a foto 4:5 ocupa a largura toda do cartão, sem faixa lateral (#1176) @smoke', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await applySession(page, author);
    await serveRealPhotos(page);
    await page.goto('/feed');

    const retrato = byKey('retrato45');
    const img = await revealCover(page, retrato);
    expect(await img.evaluate((el) => getComputedStyle(el).objectFit)).toBe(
      'contain',
    );

    // A moldura é a capa (pai da foto) e o cartão é o artigo.
    // No celular a moldura é full-bleed (#673): mesma largura e
    // mesma borda esquerda do cartão. Antes da correção ela
    // estreitava para 80% (a largura pela proporção da #1040) e
    // colava na esquerda, porque a margem automática da
    // centragem era anulada pelo shorthand de margem do
    // full-bleed: a folga virava uma faixa só, à direita da
    // foto (#1176, print do João). A espera é pela moldura
    // assentar na largura cheia depois da medida da foto.
    const frameToCard = () =>
      img.evaluate((el) => {
        const frame = el.parentElement;
        const card = el.closest('article');
        if (!frame || !card) return 0;
        return (
          frame.getBoundingClientRect().width /
          card.getBoundingClientRect().width
        );
      });
    await expect.poll(frameToCard).toBeCloseTo(1, 2);

    const geometry = await img.evaluate((el) => {
      const frame = el.parentElement;
      const card = el.closest('article');
      if (!frame || !card) return null;
      const frameBox = frame.getBoundingClientRect();
      const cardBox = card.getBoundingClientRect();
      return {
        frameWidth: frameBox.width,
        frameLeft: frameBox.left,
        frameHeight: frameBox.height,
        cardWidth: cardBox.width,
        cardLeft: cardBox.left,
      };
    });
    if (!geometry) throw new Error('capa do 4:5 sem moldura ou cartão');
    expect(
      Math.abs(geometry.frameWidth - geometry.cardWidth),
    ).toBeLessThanOrEqual(2);
    expect(
      Math.abs(geometry.frameLeft - geometry.cardLeft),
    ).toBeLessThanOrEqual(2);
    // A foto sai inteira: a altura da moldura é a da proporção
    // (largura × 1000/800), não a do quadrado.
    expect(
      Math.abs(geometry.frameHeight - (geometry.frameWidth * 1000) / 800),
    ).toBeLessThanOrEqual(3);
  });

  test('celular: carrossel em que todas cabem abraça a foto que mais precisa (#1040) @smoke', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    // Post com duas fotos que cabem inteiras no quadrado:
    // 16:9 e 3:2 — a moldura única assume a altura da 3:2.
    const wide = sizedPng(1600, 900, [200, 120, 40]);
    const taller = sizedPng(1500, 1000, [40, 120, 200]);
    const publicId = await createPostViaApi(author, {
      title: `Carrossel do abraço ${author.username}`,
      content: 'Publicação da jornada do carrossel da moldura (#1040).',
    });
    const urls: string[] = [];
    for (const png of [wide, taller]) {
      const form = new FormData();
      form.append(
        'file',
        new Blob([new Uint8Array(png)], { type: 'image/png' }),
        'foto.png',
      );
      const upload = await fetch(`${API_URL}/posts/${publicId}/images`, {
        method: 'POST',
        headers: { Cookie: author.cookieHeader },
        body: form,
      });
      if (!upload.ok) {
        throw new Error(`upload do carrossel falhou: ${upload.status}`);
      }
    }
    const detail = await fetch(`${API_URL}/posts/${publicId}`, {
      headers: { Cookie: author.cookieHeader },
    });
    const created = (await detail.json()) as {
      images?: Array<{ url: string }>;
    };
    for (const image of created.images ?? []) urls.push(image.url);
    if (urls.length !== 2) {
      throw new Error(`carrossel ficou com ${urls.length} fotos`);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await applySession(page, author);
    for (const [index, png] of [wide, taller].entries()) {
      await page.route(
        (url) => url.href === urls[index],
        (route) => route.fulfill({ contentType: 'image/png', body: png }),
      );
    }
    await page.goto('/feed');

    const first = page.locator(`img[src="${urls[0]}"]`);
    await first.scrollIntoViewIfNeeded();
    // O abraço coletivo espera TODAS as fotos medidas.
    for (const url of urls) {
      const img = page.locator(`img[src="${url}"]`);
      await expect
        .poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth))
        .toBeGreaterThan(0);
    }
    const box = await first.boundingBox();
    if (!box) throw new Error('carrossel sem caixa');
    // A moldura é a da foto que mais precisa (3:2): altura =
    // largura × 2/3 — nem o quadrado (largura × 1) nem a 16:9
    // (largura × 9/16).
    expect(Math.abs(box.height - (box.width * 2) / 3)).toBeLessThanOrEqual(3);
  });
});
