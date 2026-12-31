import { test, expect, type Locator, type Page } from '@playwright/test';
import { PNG } from 'pngjs';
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
 *
 * Jornada da #1149 (só o celular): com foto alta segurando no
 * teto de 85vh, a caixa da foto encolhe pela proporção — e fica
 * centrada na largura da tela, com faixas laterais iguais, na
 * galeria e na foto única. Antes ela ficava colada na esquerda
 * e o fundo da página aparecia numa faixa só, à direita. As
 * fotos desta jornada são servidas de verdade por interceptação
 * (serveRealTallPhotos): sem carregar, a proporção nunca é
 * medida e o regime do teto nem chega a existir.
 *
 * Jornada da #1159 (só o celular): o selo de visualizações mora
 * dentro da moldura, ancorado no canto inferior direito, e as
 * bolinhas de navegação moram no centro inferior da mesma
 * moldura. Com foto extrema (200x1000, proporção 0.2), a moldura
 * do detalhe estreita para ~143px sob o teto de 85vh e o selo
 * cobre o centro das bolinhas 2 e 3: o toque caía no selo (que
 * engole o clique) e a galeria ficava sem navegação por
 * bolinha — foi assim que a jornada da galeria do feed
 * (feed.spec.ts) estourou o tempo de clique no CI, com o selo
 * nomeado como interceptador. Bolinha é controle e selo é
 * informação: a navegação fica acima do selo na moldura, e esta
 * jornada clica as três bolinhas com o selo presente e a
 * moldura estreita medida.
 *
 * Atualização da #1156 (só o celular): o post aberto virou uma
 * PÁGINA — não há mais diálogo no celular. As jornadas de
 * celular desta spec ancoram na casca da página
 * (openPostOnMobile); as de PC seguem no diálogo. As geometrias
 * conferidas (barra de 46px, foto centrada no teto, bolinhas
 * dentro da foto e acima do selo) são as mesmas.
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

/**
 * PNG sólido alto (450x1000, proporção 0.45): no viewport do
 * celular (390x844), a altura em largura cheia seria ~867px,
 * acima do teto de 85vh (~717px) — é o regime em que a caixa da
 * foto encolhe pela proporção, o caso da #1149.
 */
function tallPng(): Buffer {
  const png = new PNG({ width: 450, height: 1000 });
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = 92;
    png.data[i + 1] = 235;
    png.data[i + 2] = 174;
    png.data[i + 3] = 255;
  }
  return PNG.sync.write(png);
}

async function addTallPhoto(user: E2eUser, postId: string, name: string) {
  const form = new FormData();
  form.append(
    'file',
    new Blob([new Uint8Array(tallPng())], { type: 'image/png' }),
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

/** URLs das fotos do post, como a API as devolve depois do upload. */
async function postImageUrls(user: E2eUser, postId: string): Promise<string[]> {
  const response = await fetch(`${API_URL}/posts/${postId}`, {
    headers: { Cookie: user.cookieHeader },
  });
  if (!response.ok) {
    throw new Error(`detalhe do post ${postId} falhou: ${response.status}`);
  }
  const post = (await response.json()) as {
    imageURL?: string;
    images?: Array<{ url: string }>;
  };
  const urls = (post.images ?? []).map((image) => image.url);
  if (post.imageURL && !urls.includes(post.imageURL)) {
    urls.push(post.imageURL);
  }
  return urls;
}

/**
 * Entrega os bytes reais das fotos altas nas URLs delas. Sem
 * isto a jornada não mede nada: o upload da stack E2E cai no
 * provedor stub do back (perfil e2e), que descarta os bytes e
 * devolve uma URL que ninguém serve — a foto nunca carrega no
 * navegador, a proporção nunca é medida e a moldura fica na
 * proporção provisória. É o mesmo remate da jornada da moldura
 * (feed-photo-frame.spec.ts, serveRealPhotos): interceptar a URL
 * e cumprir com os bytes de verdade. As asserções da jornada não
 * mudam — o que muda é a foto carregar, como em produção.
 */
async function serveRealTallPhotos(page: Page, urls: string[]) {
  for (const url of urls) {
    await page.route(
      (candidate) => candidate.href === url,
      (route) => route.fulfill({ contentType: 'image/png', body: tallPng() }),
    );
  }
}

/**
 * PNG sólido extremo (200x1000, proporção 0.2): no viewport do
 * celular (390x844), a moldura do detalhe sob o teto de 85vh
 * estreita para ~143px — o regime da #1159, em que o selo de
 * visualizações (ancorado no canto da moldura) alcança o centro
 * das bolinhas de navegação.
 */
function extremePng(): Buffer {
  const png = new PNG({ width: 200, height: 1000 });
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = 160;
    png.data[i + 1] = 40;
    png.data[i + 2] = 160;
    png.data[i + 3] = 255;
  }
  return PNG.sync.write(png);
}

async function addExtremePhoto(user: E2eUser, postId: string, name: string) {
  const form = new FormData();
  form.append(
    'file',
    new Blob([new Uint8Array(extremePng())], { type: 'image/png' }),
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

/** Entrega os bytes reais das fotos extremas nas URLs delas (ver serveRealTallPhotos). */
async function serveRealExtremePhotos(page: Page, urls: string[]) {
  for (const url of urls) {
    await page.route(
      (candidate) => candidate.href === url,
      (route) =>
        route.fulfill({ contentType: 'image/png', body: extremePng() }),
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
 * Post aberto no celular (#1156): não há diálogo — o post é uma
 * página e quem faz o papel do contêiner do detalhe é a casca
 * dela, a div direta do body que abriga a barra "Publicação"
 * (o botão Voltar mora nela desde a primeira pintura). O feed
 * de trás sai de cena, então procurar dentro da casca é o
 * equivalente ao escopo do diálogo no PC.
 */
function mobileDetailScope(page: Page) {
  return page.locator('body > div:not(#root)', {
    has: page.getByRole('button', { name: 'Voltar' }),
  });
}

async function openPostOnMobile(page: Page, id: string) {
  await page.goto(`/post/${id}`);
  const scope = mobileDetailScope(page);
  await expect(scope).toBeVisible();
  await expect(page.getByRole('dialog', { name: /publicação/i })).toHaveCount(
    0,
  );
  return scope;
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

/** Caixa completa da maior imagem do contêiner (a foto do post). */
async function largestImageFullBox(scope: Locator) {
  const images = scope.locator('img');
  const count = await images.count();
  let best: { x: number; y: number; width: number; height: number } | null =
    null;
  let bestArea = 0;
  for (let i = 0; i < count; i++) {
    const box = await images.nth(i).boundingBox();
    if (box && box.width * box.height > bestArea) {
      bestArea = box.width * box.height;
      best = box;
    }
  }
  return best;
}

/**
 * Contrato da #1149 no post aberto do celular: com a foto alta
 * segurando no teto de 85vh, a caixa da foto encolhe pela
 * proporção e fica CENTRADA na largura da tela — as faixas
 * laterais são iguais. Antes da correção a caixa ficava colada
 * na esquerda: faixa zero de um lado e a faixa inteira do outro.
 */
async function expectCenteredTallPhoto(scope: Locator, viewportHeight: number) {
  // Espera a foto carregar e a caixa assentar no teto: antes da
  // medida, a altura é a do 4/3 provisório (ou zero, na foto
  // única), bem abaixo dos 85vh.
  await expect
    .poll(async () => (await largestImageFullBox(scope))?.height ?? 0, {
      timeout: 15_000,
    })
    .toBeGreaterThan(viewportHeight * 0.8);
  // A caixa de referência é a do contêiner do detalhe: no
  // celular da #1156, a casca da página, que é a largura da tela.
  const frameBox = await scope.boundingBox();
  const photo = await largestImageFullBox(scope);
  if (!frameBox || !photo) {
    throw new Error('contêiner ou foto alta sem caixa');
  }
  // A altura é a do teto: o regime da #1149 é este.
  expect(Math.abs(photo.height - viewportHeight * 0.85)).toBeLessThanOrEqual(3);
  const leftGap = photo.x - frameBox.x;
  const rightGap = frameBox.x + frameBox.width - (photo.x + photo.width);
  // Sobrou faixa dos dois lados (a foto encolheu de verdade)...
  expect(leftGap).toBeGreaterThan(10);
  expect(rightGap).toBeGreaterThan(10);
  // ...e as faixas são iguais: nada de faixa de um lado só.
  expect(Math.abs(leftGap - rightGap)).toBeLessThanOrEqual(2);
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
    // O article é o do detalhe, dentro da casca da página: o
    // article do feed continua montado atrás (fora de cena) e o
    // `.first()` da página casava com ele.
    const article = mobileDetailScope(page).locator('article').first();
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
    // caixa da foto, como no PC e no feed. Desde a #1156 o
    // detalhe do celular é a página do post, sem diálogo.
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileScope = await openPostOnMobile(page, postId);
    const mobileDot = mobileScope.getByRole('button', { name: 'Foto 1' });
    await expect(mobileDot).toBeVisible();
    const mobileImgBox = await largestImageBox(mobileScope);
    const mobileDotBox = await mobileDot.boundingBox();
    if (!mobileImgBox || !mobileDotBox) {
      throw new Error('foto ou bolinha do celular sem caixa');
    }
    expect(mobileDotBox.y).toBeGreaterThanOrEqual(mobileImgBox.y);
    expect(mobileDotBox.y + mobileDotBox.height).toBeLessThanOrEqual(
      mobileImgBox.y + mobileImgBox.height + 2,
    );
    await mobileScope.getByRole('button', { name: 'Voltar' }).click();
    await expect(mobileScope).toBeHidden();
  });
});

test.describe('post aberto — foto alta centrada no celular (#1149)', () => {
  test('galeria e foto única: no teto de 85vh, faixas laterais iguais @smoke', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const author = await createConfirmedUser('autor');
    await applySession(page, author);

    // Galeria: duas fotos altas — no post aberto do celular a
    // moldura encolhe pelo teto e centra, sem faixa de um lado só.
    const galleryId = await createPostViaApi(author, {
      title: `Galeria alta ${author.username}`,
      content: 'Duas fotos altas para o teto de 85vh.',
    });
    await addTallPhoto(author, galleryId, 'alta-um.png');
    await addTallPhoto(author, galleryId, 'alta-dois.png');
    await serveRealTallPhotos(page, await postImageUrls(author, galleryId));
    const galleryScope = await openPostOnMobile(page, galleryId);
    await expectCenteredTallPhoto(galleryScope, 844);
    await galleryScope.getByRole('button', { name: 'Voltar' }).click();
    await expect(galleryScope).toBeHidden();

    // Foto única: o mesmo contrato no caminho sem carrossel — o
    // elemento da imagem encolhe pelo teto e centra na moldura.
    const singleId = await createPostViaApi(author, {
      title: `Foto alta ${author.username}`,
      content: 'Uma foto alta para o teto de 85vh.',
    });
    await addTallPhoto(author, singleId, 'alta-unica.png');
    await serveRealTallPhotos(page, await postImageUrls(author, singleId));
    const singleScope = await openPostOnMobile(page, singleId);
    await expectCenteredTallPhoto(singleScope, 844);
    await singleScope.getByRole('button', { name: 'Voltar' }).click();
    await expect(singleScope).toBeHidden();
  });
});

test.describe('post aberto — selo de visualizações e bolinhas (#1159)', () => {
  test('celular: com foto extrema, o selo não cobre as bolinhas e a navegação responde @smoke', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const author = await createConfirmedUser('autor');
    await applySession(page, author);

    // Galeria de fotos extremas (0.2): a moldura do detalhe
    // estreita sob o teto de 85vh até o selo de visualizações,
    // no canto inferior direito da moldura, alcançar o centro
    // das bolinhas 2 e 3.
    const postId = await createPostViaApi(author, {
      title: `Galeria extrema ${author.username}`,
      content: 'Três fotos extremas para a moldura estreita.',
    });
    await addExtremePhoto(author, postId, 'extrema-um.png');
    await addExtremePhoto(author, postId, 'extrema-dois.png');
    await addExtremePhoto(author, postId, 'extrema-tres.png');
    await serveRealExtremePhotos(page, await postImageUrls(author, postId));
    const scope = await openPostOnMobile(page, postId);

    // A moldura assentou no regime estreito: foto medida, altura
    // no teto de 85vh e largura bem abaixo da largura da tela.
    await expect
      .poll(async () => (await largestImageFullBox(scope))?.height ?? 0, {
        timeout: 15_000,
      })
      .toBeGreaterThan(844 * 0.8);
    const photo = await largestImageFullBox(scope);
    if (!photo) {
      throw new Error('foto extrema sem caixa');
    }
    expect(photo.width).toBeLessThan(200);

    // A precondição do defeito: o selo de visualizações do
    // próprio post está presente dentro da moldura.
    await expect(scope.getByLabel(/Visualizações:/)).toBeVisible();

    // O toque cai nas bolinhas, não no selo: a navegação anda
    // pelas três fotos e volta, com o selo no lugar.
    const dot = (n: number) =>
      scope.getByRole('button', { name: new RegExp(`^foto ${n}$`, 'i') });
    await dot(2).click();
    await expect(dot(2)).toHaveAttribute('aria-current', 'true');
    await expect(scope.getByText('2/3')).toBeVisible();
    await dot(3).click();
    await expect(dot(3)).toHaveAttribute('aria-current', 'true');
    await expect(scope.getByText('3/3')).toBeVisible();
    await dot(1).click();
    await expect(dot(1)).toHaveAttribute('aria-current', 'true');
    await expect(scope.getByText('1/3')).toBeVisible();
  });
});
