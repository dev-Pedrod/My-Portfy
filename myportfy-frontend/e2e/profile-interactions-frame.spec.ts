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
 * Regressão da #1065: no celular, a foto do post embutido nas
 * Interações do perfil nascia full-bleed (borda a borda do
 * cartão, como no feed) e a moldura que abraça (#1040) encolhia
 * conforme o formato — a foto ficava deslocada da coluna do
 * texto, e o deslocamento mudava com o formato. A correção é a
 * variante `embedded` do PostComponent, usada só pela lista de
 * interações: no celular a moldura ocupa a coluna do texto
 * inteira (a margem de 1.6rem do PostContent) e assume o
 * formato da foto; retrato extremo segue no quadrado com
 * recorte. No PC e no feed NADA muda — a segunda metade desta
 * jornada é a sonda de igualdade com a geometria de hoje.
 *
 * Atualização (#1176): no feed do celular o retrato 4:5
 * deixou o abraço de 80% e passou a ocupar a largura cheia,
 * com a altura na proporção dele; a sonda do feed guarda esse
 * contrato novo no celular e segue com o de hoje no desktop.
 *
 * Como na jornada da moldura do feed, a stack E2E não serve os
 * bytes das imagens: a jornada intercepta o pedido de cada foto
 * e entrega um PNG de verdade com as dimensões do caso, porque
 * é a medida das dimensões naturais que decide o encaixe e a
 * moldura.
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
    title: 'Foto larga das interações',
    width: 1600,
    height: 900,
    rgb: [220, 40, 40],
  },
  {
    key: 'quadrada',
    title: 'Foto quadrada das interações',
    width: 1000,
    height: 1000,
    rgb: [40, 180, 80],
  },
  {
    key: 'alta',
    title: 'Foto alta das interações',
    width: 900,
    height: 1600,
    rgb: [40, 80, 220],
  },
  {
    key: 'retrato45',
    title: 'Foto quatro por cinco das interações',
    width: 800,
    height: 1000,
    rgb: [230, 180, 40],
  },
];

type Box = { x: number; y: number; width: number; height: number };

test.describe('foto do post embutido nas Interações (#1065)', () => {
  let author: E2eUser;
  let reactor: E2eUser;
  const cases: PhotoCase[] = [];

  test.beforeAll(async () => {
    test.setTimeout(180_000);
    author = await createConfirmedUser('molduraautor');
    reactor = await createConfirmedUser('moldurareagiu');
    const postIds: string[] = [];
    for (const photo of PHOTOS) {
      const png = sizedPng(photo.width, photo.height, photo.rgb);
      const publicId = await createPostViaApi(author, {
        title: `${photo.title} ${author.username}`,
        content: 'Publicação da jornada da moldura das interações (#1065).',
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
      postIds.push(publicId);
    }

    // Quem reage é o dono do perfil visitado: as Interações dele
    // embutem os 4 posts.
    const reaction = await fetch(`${API_URL}/posts/reactions/batch`, {
      method: 'POST',
      headers: {
        Cookie: reactor.cookieHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        items: postIds.map((id, index) => ({
          target: 'POST',
          id,
          type: '❤️',
          at: Date.now() + index,
        })),
      }),
    });
    if (!reaction.ok) {
      throw new Error(`reações da jornada falharam: ${reaction.status}`);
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

  function byKey(key: string): PhotoCase {
    const found = cases.find((photo) => photo.key === key);
    if (!found) throw new Error(`caso ${key} não criado`);
    return found;
  }

  /** Espera a foto montar e ser medida (é a medida que decide a moldura). */
  async function revealPhoto(
    scope: Locator,
    photo: PhotoCase,
  ): Promise<Locator> {
    const img = scope.locator(`img[src="${photo.imageURL}"]`);
    await img.scrollIntoViewIfNeeded();
    await expect
      .poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth))
      .toBe(photo.width);
    return img;
  }

  async function boxOf(locator: Locator): Promise<Box> {
    const box = await locator.boundingBox();
    if (!box) throw new Error('elemento sem caixa');
    return box;
  }

  /** Abre o perfil de quem reagiu e expande as Interações (a prévia mostra 2). */
  async function openInteractions(page: Page): Promise<Locator> {
    await applySession(page, reactor);
    await serveRealPhotos(page);
    await page.goto(`/u/${reactor.username}`);
    // Nome exato: sem `exact`, o título da seção casa por trecho
    // com os títulos dos posts ("Foto ... das interações ..."),
    // que também são headings, e o localizador resolve para
    // vários elementos (strict mode violation).
    await expect(
      page.getByRole('heading', { name: 'Interações', exact: true }),
    ).toBeVisible({ timeout: 20_000 });
    // O botão só entra no DOM depois que a consulta de
    // interações resolve (ele depende do total > 2), e a prévia
    // é um corte de 2 itens no cliente: conferir `count()` uma
    // única vez, sem esperar, pulava o clique quando a consulta
    // ainda não tinha voltado e a lista ficava em 2 para
    // sempre. A espera é pela condição observável (botão
    // visível), no padrão da skill: sem sleep fixo.
    const showAll = page.getByRole('button', {
      name: 'Ver todas as interações',
    });
    await expect(showAll).toBeVisible({ timeout: 20_000 });
    await showAll.click();
    const list = page.getByRole('list', {
      name: new RegExp(`Interações de ${reactor.fullName}`),
    });
    // Padrão da jornada de favoritos corrigida na #1086: rola a
    // página até todos os cartões montarem antes de afirmar e
    // medir.
    await expect(async () => {
      if ((await list.locator('article').count()) === cases.length) return;
      await page.evaluate(() => window.scrollBy(0, window.innerHeight));
      expect(await list.locator('article').count()).toBe(cases.length);
    }).toPass({ timeout: 30_000, intervals: [300, 500, 1_000] });
    await expect(list.locator('article')).toHaveCount(cases.length, {
      timeout: 20_000,
    });
    return list;
  }

  function articleIn(list: Locator, photo: PhotoCase): Locator {
    return list
      .locator('li')
      .filter({ hasText: `${photo.title} ${author.username}` })
      .locator('article');
  }

  /** Altura da moldura pelo formato: a moldura assume a
   * proporção da foto; quadrada e retrato extremo (recorte)
   * ficam no quadrado; o 4:5 abraça com a moldura na proporção
   * dele (altura = largura / 0.8). */
  function expectFrameHeight(photo: PhotoCase, imgBox: Box) {
    if (photo.key === 'larga') {
      expect(
        Math.abs(imgBox.height - (imgBox.width * 9) / 16),
      ).toBeLessThanOrEqual(3);
    } else if (photo.key === 'retrato45') {
      expect(Math.abs(imgBox.height - imgBox.width / 0.8)).toBeLessThanOrEqual(
        3,
      );
    } else {
      expect(Math.abs(imgBox.height - imgBox.width)).toBeLessThanOrEqual(2);
    }
  }

  /** Moldura recuada `inset` px dos dois lados do post. */
  function expectInset(imgBox: Box, articleBox: Box, inset: number) {
    expect(Math.abs(imgBox.x - articleBox.x - inset)).toBeLessThanOrEqual(2);
    expect(
      Math.abs(
        articleBox.x + articleBox.width - (imgBox.x + imgBox.width) - inset,
      ),
    ).toBeLessThanOrEqual(2);
  }

  /** Abraço do 4:5 fora da coluna cheia: moldura de 80% da
   * largura do post, centrada, com a altura do quadrado. */
  function expectCenteredHug(imgBox: Box, articleBox: Box) {
    const leftGap = imgBox.x - articleBox.x;
    const rightGap =
      articleBox.x + articleBox.width - (imgBox.x + imgBox.width);
    expect(Math.abs(imgBox.width - articleBox.width * 0.8)).toBeLessThanOrEqual(
      3,
    );
    expect(Math.abs(leftGap - rightGap)).toBeLessThanOrEqual(2);
    expect(Math.abs(imgBox.height - articleBox.width)).toBeLessThanOrEqual(3);
  }

  test('celular: a moldura alinha com a coluna do texto nos 4 formatos @smoke', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    const list = await openInteractions(page);

    for (const photo of cases) {
      const article = articleIn(list, photo);
      const img = await revealPhoto(article, photo);
      const articleBox = await boxOf(article);
      const imgBox = await boxOf(img);
      const titleBox = await boxOf(article.locator('h2'));

      // A coluna do texto no celular começa e termina a 1.6rem
      // (16px) das bordas do post: é onde o título mora. Sem a
      // correção a moldura nascia colada nas bordas do cartão
      // (margem 0), deslocada do texto.
      expect(Math.abs(imgBox.x - titleBox.x)).toBeLessThanOrEqual(2);
      expectInset(imgBox, articleBox, 16);
      expectFrameHeight(photo, imgBox);
    }
  });

  test('desktop: a geometria das Interações é a de hoje (sonda de igualdade) @smoke', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1280, height: 900 });
    const list = await openInteractions(page);

    for (const photo of cases) {
      const article = articleIn(list, photo);
      const img = await revealPhoto(article, photo);
      const articleBox = await boxOf(article);
      const imgBox = await boxOf(img);

      if (photo.key === 'retrato45') {
        expectCenteredHug(imgBox, articleBox);
      } else {
        // Margem padrão de 2rem (20px) dos dois lados, como hoje.
        expectInset(imgBox, articleBox, 20);
        expectFrameHeight(photo, imgBox);
      }
    }
  });

  test('feed: os mesmos posts seguem com a geometria de hoje, no celular e no desktop (sonda de igualdade) @smoke', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await applySession(page, reactor);
    await serveRealPhotos(page);

    async function measureInFeed(photo: PhotoCase) {
      const card = page
        .locator('article')
        .filter({ hasText: `${photo.title} ${author.username}` })
        .first();
      const img = card.locator(`img[src="${photo.imageURL}"]`);
      for (let attempt = 0; attempt < 30; attempt += 1) {
        if ((await img.count()) > 0) {
          await img.scrollIntoViewIfNeeded();
          const loaded = await img
            .evaluate((el: HTMLImageElement) => el.naturalWidth)
            .catch(() => 0);
          if (loaded === photo.width) {
            return { card, img };
          }
        }
        await page.evaluate(() => window.scrollBy(0, 600));
        await page.waitForTimeout(150);
      }
      throw new Error(`capa do caso ${photo.key} não montou no feed`);
    }

    // Celular: full-bleed (#673) — a foto vai de borda a borda
    // do post; desde a #1176 o 4:5 também vai, com a altura na
    // proporção dele (o abraço de 80% ficou só no desktop).
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/feed');
    for (const photo of cases) {
      const { card, img } = await measureInFeed(photo);
      const articleBox = await boxOf(card);
      const imgBox = await boxOf(img);
      if (photo.key === 'retrato45') {
        // Largura cheia (#1176): a moldura ocupa a largura
        // toda do post (fator 1,0) e a altura segue a
        // proporção 4:5 da foto (largura / 0.8), sem afirmar
        // o x — largura cheia encosta nas duas bordas.
        expect(Math.abs(imgBox.width - articleBox.width)).toBeLessThanOrEqual(
          3,
        );
        expect(
          Math.abs(imgBox.height - imgBox.width / 0.8),
        ).toBeLessThanOrEqual(3);
      } else {
        expectInset(imgBox, articleBox, 0);
        expectFrameHeight(photo, imgBox);
      }
    }

    // Desktop: margem de 2rem e o abraço da #924, como hoje.
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/feed');
    for (const photo of cases) {
      const { card, img } = await measureInFeed(photo);
      const articleBox = await boxOf(card);
      const imgBox = await boxOf(img);
      if (photo.key === 'retrato45') {
        expectCenteredHug(imgBox, articleBox);
      } else {
        expectInset(imgBox, articleBox, 20);
        expectFrameHeight(photo, imgBox);
      }
    }
  });
});
