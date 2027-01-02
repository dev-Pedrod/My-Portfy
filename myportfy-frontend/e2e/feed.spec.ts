import { test, expect, type Locator, type Page } from '@playwright/test';
import {
  API_URL,
  addPhotoToPost,
  applySession,
  createConfirmedUser,
  createPostViaApi,
  largeNoisyPng,
  solidPng,
  type E2eUser,
} from './helpers';

/**
 * Escopo do post aberto. No PC é o diálogo do detalhe (#1109);
 * no celular (até 820px) o post aberto é uma PÁGINA (#1156):
 * não há papel de diálogo e quem contém o detalhe é a casca da
 * página — a div direta do body que abriga a barra "Publicação"
 * (o botão Voltar mora nela desde a primeira pintura). O fundo
 * sai de cena, então procurar dentro da casca é o equivalente
 * ao escopo do diálogo.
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
  const detail = detailScope(page);
  await expect(detail).toBeVisible();
  return detail;
}

/**
 * Post com foto para as jornadas do detalhe: desde a #1109 o
 * post aberto com foto no PC é o modal de duas colunas (o sem
 * foto abre em coluna única, #1216) — quem exercita o detalhe
 * com foto (reagir, comentar, editar, excluir...) semeia o
 * post já com mídia.
 */
async function createDetailPost(
  author: E2eUser,
  data: { title: string; content: string },
): Promise<string> {
  const id = await createPostViaApi(author, data);
  await addPhotoToPost(author, id);
  return id;
}

test.describe('feed e publicações', () => {
  test('feed pede login ao visitante e devolve ao feed @smoke', async ({
    browser,
  }) => {
    // Desde a #598/#601 a leitura de conteúdo exige autenticação e a
    // rota é privada no front: o visitante cai no login com o
    // convite (sem "sessão expirou") e, ao entrar, volta ao feed.
    const author = await createConfirmedUser('autor');
    const title = `Feed público ${author.username}`;
    await createPostViaApi(author, {
      title,
      content: 'Conteúdo legível sem login.',
    });
    const context = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    const page = await context.newPage();
    await page.goto('/feed?scope=general');
    await expect(page).toHaveURL(/\/signin/);
    await expect(page.getByText('Faça login para continuar.')).toBeVisible();
    await expect(page.getByText(title)).toHaveCount(0);
    // Entrar a partir do redirecionamento devolve ao destino.
    await page.getByLabel(/nome de usuário ou e-mail/i).fill(author.username);
    await page.getByLabel(/^senha$/i).fill(author.password);
    await page.getByRole('button', { name: /^entrar$/i }).click();
    await expect(page).toHaveURL(/\/feed/);
    await expect(page.getByText(title)).toBeVisible({ timeout: 20_000 });
    await context.close();
  });

  test('criar publicação pela tela com hashtag de categoria @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('autor');
    await applySession(page, author);
    const title = `Jornada ${author.username}`;
    await page.goto('/feed');
    await page
      .getByRole('button', { name: /criar publicação/i })
      .first()
      .click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: /^título$/i }).fill(title);
    await dialog
      .getByLabel(/conteúdo da publicação/i)
      .fill('Conteúdo da jornada E2E #Tecnologia');
    // O autocomplete da hashtag abre em portal fora do diálogo (#1179):
    // a lista é a listbox que o campo aponta em aria-controls.
    // Escolher a categoria fecha a lista e vincula o chip.
    const content = dialog.getByLabel(/conteúdo da publicação/i);
    await expect(content).toHaveAttribute('aria-controls', /.+/);
    const listId = await content.getAttribute('aria-controls');
    const suggestions = page.locator(`[id="${listId}"]`);
    await expect(suggestions).toHaveAttribute('role', 'listbox');
    await suggestions.getByRole('option', { name: /tecnologia/i }).click();
    await dialog.getByRole('button', { name: /^publicar$/i }).click();

    await expect(page.getByText(title)).toBeVisible();
    // Categoria vinculada fica oculta no card (#301): sem badge
    // nem filtro de tipos; a hashtag continua no texto do post.
    await expect(page.getByText(/#Tecnologia/).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /^todos$/i })).toHaveCount(0);
  });

  test('foto grande sobe em resolução real e a visualização cheia pede derivada grande @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('fotogrande');
    await applySession(page, author);
    const title = `Foto grande ${author.username}`;
    await page.goto('/feed');
    await page
      .getByRole('button', { name: /criar publicação/i })
      .first()
      .click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: /^título$/i }).fill(title);
    await dialog
      .getByLabel(/conteúdo da publicação/i)
      .fill('Publicação com foto de celular em resolução real.');
    await dialog.getByLabel(/adicionar imagem/i).setInputFiles({
      name: 'celular.png',
      mimeType: 'image/png',
      buffer: largeNoisyPng(),
    });
    // Anexar abre o editor (#1041): o "Avançar" joga a(s)
    // foto(s) na galeria do composer.
    const attachEditor = page.getByRole('dialog', { name: 'Editar fotos' });
    await attachEditor.getByRole('button', { name: 'Avançar' }).click();
    await expect(attachEditor).toBeHidden();
    await dialog.getByRole('button', { name: /^publicar$/i }).click();
    // O composer só fecha depois que o upload da foto grande termina.
    await expect(dialog).toBeHidden({ timeout: 30_000 });
    await expect(page.getByText(title)).toBeVisible();

    // Abre a publicação criada pelo feed: a URL usa o publicId.
    await page.getByText(title).first().click();
    const detail = detailScope(page);
    await expect(detail).toBeVisible();
    const publicId = /\/post\/([\w-]+)/.exec(page.url())?.[1];
    expect(publicId).toBeTruthy();

    // A foto de ~9,7MB e 2200px foi aceita e guardada (o teto antigo
    // era 5MB): a URL salva existe e não carrega o teto w_1600. Na
    // stack E2E o provedor de imagem é stub (URL sem a transformação
    // do Cloudinary); as derivadas por contexto são cobertas pelos
    // testes unitários de variantes e do avatar.
    const detailResponse = await fetch(`${API_URL}/posts/${publicId}`, {
      headers: { Cookie: author.cookieHeader },
    });
    const created = (await detailResponse.json()) as {
      imageURL?: string;
    };
    expect(created.imageURL).toBeTruthy();
    expect(created.imageURL).not.toContain('w_1600');
    // A foto é o img da URL salva dentro do article do detalhe:
    // no modo página (#1156) a casca também abriga a navbar do
    // app, e o primeiro img dela é a logo; dentro do article, o
    // primeiro img é o avatar do autor. A URL mira a foto mesma.
    const photo = detail
      .locator('article')
      .locator(`img[src="${created.imageURL}"]`);
    // O PostImage do detalhe não tem aspect-ratio nem dimensões
    // antes da carga: a caixa nasce vazia e o toBeVisible lê
    // "hidden" até o download terminar, e a foto de ~9,7MB passa
    // do orçamento esperando a caixa nascer. Espera a carga real
    // primeiro (o idioma das specs de moldura): naturalWidth > 0
    // afirma que a foto em resolução real carregou, que é o
    // assunto deste teste; só então a visibilidade é conferida.
    await expect
      .poll(() => photo.evaluate((el: HTMLImageElement) => el.naturalWidth), {
        // Same 30s budget as the large photo upload above: the
        // full-resolution download can outlast the default poll
        // timeout on a slow suite.
        timeout: 30_000,
      })
      .toBeGreaterThan(0);
    await expect(photo).toBeVisible();
  });

  test('prévia abaixo do texto, sem etapa de recorte, e capa quadrada no feed após recarregar @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('natural');
    await applySession(page, author);
    const title = `Natural ${author.username}`;
    await page.goto('/feed');
    await page
      .getByRole('button', { name: /criar publicação/i })
      .first()
      .click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: /^título$/i }).fill(title);
    await dialog
      .getByLabel(/conteúdo da publicação/i)
      .fill('Publicação com foto quadrada no feed, sem etapa de recorte.');
    await dialog.getByLabel(/adicionar imagem/i).setInputFiles({
      name: 'natural.png',
      mimeType: 'image/png',
      buffer: solidPng(),
    });
    // Anexar abre o editor (#1041): o "Avançar" joga a(s)
    // foto(s) na galeria do composer.
    const attachEditor = page.getByRole('dialog', { name: 'Editar fotos' });
    await attachEditor.getByRole('button', { name: 'Avançar' }).click();
    await expect(attachEditor).toBeHidden();

    // A prévia nasce abaixo do campo de texto (#851), na ordem de
    // leitura do post publicado (texto → fotos), e o título não tem
    // mais o rótulo "Título (opcional)".
    const preview = dialog.locator('img[src^="data:image/png"]').first();
    await expect(preview).toBeVisible();
    await expect(dialog.getByText(/título \(opcional\)/i)).toHaveCount(0);
    await preview.scrollIntoViewIfNeeded();
    const previewBox = await preview.boundingBox();
    const contentBox = await dialog
      .getByLabel(/conteúdo da publicação/i)
      .boundingBox();
    if (!previewBox || !contentBox) {
      throw new Error('composer sem caixas para comparar a posição');
    }
    expect(previewBox.y).toBeGreaterThanOrEqual(
      contentBox.y + contentBox.height,
    );

    // Sem etapa de recorte (#709): da prévia publica direto.
    await dialog.getByRole('button', { name: /^publicar$/i }).click();
    await expect(dialog).toBeHidden({ timeout: 30_000 });
    await expect(page.getByText(title)).toBeVisible();

    await page.getByText(title).first().click();
    await expect(detailScope(page)).toBeVisible();
    const publicId = /\/post\/([\w-]+)/.exec(page.url())?.[1];
    expect(publicId).toBeTruthy();
    const detailResponse = await fetch(`${API_URL}/posts/${publicId}`, {
      headers: { Cookie: author.cookieHeader },
    });
    const created = (await detailResponse.json()) as {
      imageURL?: string;
    };
    expect(created.imageURL).toBeTruthy();

    // No feed, a capa é a moldura quadrada 1:1 da #829 — sempre o
    // mesmo tamanho, qualquer que seja o formato da foto (o detalhe
    // segue com a foto inteira da #709). O encaixe dentro da
    // moldura é o híbrido da #857: foto inteira (contain) de 4:5
    // para cima, cover no retrato extremo, decidido pela proporção
    // medida no carregamento. A stack E2E serve os bytes reais da
    // foto (o stub os guarda no volume compartilhado, #1156), a
    // foto deste post é quadrada e a proporção medida (1) cai no
    // contain da #857 — que na moldura quadrada preenche igual ao
    // cover, sem faixa nenhuma, como a própria regra documenta.
    // Os demais casos da regra híbrida (16:9 e 4:5 inteiras, 9:16
    // cortada) são cobertos pelos testes de componente com
    // dimensões naturais simuladas (#857). Os sinais estáveis são
    // o fit e a geometria da caixa.
    const readCover = async () => {
      const cover = page.locator(`img[src="${created.imageURL}"]`);
      await expect(cover).toBeAttached();
      await cover.scrollIntoViewIfNeeded();
      const fit = await cover.evaluate(
        (img) => getComputedStyle(img).objectFit,
      );
      const box = await cover.boundingBox();
      if (!box) throw new Error('capa do feed sem caixa para medir');
      return { fit, box };
    };
    await page.goto('/feed');
    const first = await readCover();
    expect(first.fit).toBe('contain');
    expect(Math.abs(first.box.width - first.box.height)).toBeLessThanOrEqual(1);

    // E continua quadrada depois de recarregar (veio da API, não do
    // composer).
    await page.reload();
    const reloaded = await readCover();
    expect(reloaded.fit).toBe('contain');
    expect(
      Math.abs(reloaded.box.width - reloaded.box.height),
    ).toBeLessThanOrEqual(1);
  });

  test('várias fotos: reordenar no composer e navegar no carrossel @smoke', async ({
    page,
  }, testInfo) => {
    const author = await createConfirmedUser('galeria');
    await applySession(page, author);
    const title = `Galeria ${author.username}`;
    await page.goto('/feed');
    await page
      .getByRole('button', { name: /criar publicação/i })
      .first()
      .click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: /^título$/i }).fill(title);
    await dialog
      .getByLabel(/conteúdo da publicação/i)
      .fill('Publicação com três fotos reordenadas no composer.');
    await dialog.getByLabel(/adicionar imagem/i).setInputFiles([
      {
        name: 'foto-a.png',
        mimeType: 'image/png',
        buffer: solidPng(220, 40, 40),
      },
      {
        name: 'foto-b.png',
        mimeType: 'image/png',
        buffer: solidPng(40, 180, 80),
      },
      {
        name: 'foto-c.png',
        mimeType: 'image/png',
        buffer: solidPng(40, 80, 220),
      },
    ]);
    // Anexar abre o editor (#1041): o "Avançar" joga a(s)
    // foto(s) na galeria do composer.
    const attachEditor = page.getByRole('dialog', { name: 'Editar fotos' });
    await attachEditor.getByRole('button', { name: 'Avançar' }).click();
    await expect(attachEditor).toBeHidden();

    // A faixa mostra as três fotos, com a primeira como capa.
    await expect(dialog.getByText('3 fotos')).toBeVisible();
    const thumbs = dialog.getByRole('button', { name: /foto \d+ de 3/i });
    await expect(thumbs).toHaveCount(3);

    // A galeria fica abaixo do campo de texto e acima do rodapé,
    // na ordem de leitura do post publicado (#851): texto → fotos
    // → Publicar, conferido pela ordem no DOM do diálogo.
    const contentHandle = await dialog
      .getByLabel(/conteúdo da publicação/i)
      .elementHandle();
    const publishHandle = await dialog
      .getByRole('button', { name: /^publicar$/i })
      .elementHandle();
    const thumbHandle = await thumbs.first().elementHandle();
    if (!contentHandle || !publishHandle || !thumbHandle) {
      throw new Error('composer sem elementos para conferir a ordem');
    }
    // A função do evaluate roda no navegador: a máscara de posição
    // vem do Node global da página, não de variável deste processo.
    await expect(
      contentHandle.evaluate(
        (element, other) =>
          Boolean(
            element.compareDocumentPosition(other as Node) &
            Node.DOCUMENT_POSITION_FOLLOWING,
          ),
        thumbHandle,
      ),
    ).resolves.toBe(true);
    await expect(
      thumbHandle.evaluate(
        (element, other) =>
          Boolean(
            element.compareDocumentPosition(other as Node) &
            Node.DOCUMENT_POSITION_FOLLOWING,
          ),
        publishHandle,
      ),
    ).resolves.toBe(true);
    const srcsBefore = await thumbs.evaluateAll((buttons) =>
      buttons.map(
        (button) => button.querySelector('img')?.getAttribute('src') ?? '',
      ),
    );

    // Com a galeria abaixo do texto (#851), a faixa pode nascer
    // fora da área visível do diálogo, que rola por dentro: sem
    // trazer a faixa à vista, as caixas das miniaturas caem fora
    // da viewport e o mouse não alcança a primeira miniatura.
    await thumbs.first().scrollIntoViewIfNeeded();

    // Arrasta a primeira miniatura até a última posição: as outras
    // abrem espaço ao vivo e a ordem confirma ao soltar.
    const firstBox = await thumbs.first().boundingBox();
    const lastBox = await thumbs.last().boundingBox();
    if (!firstBox || !lastBox) {
      throw new Error('faixa de fotos sem caixas para arrastar');
    }
    await page.mouse.move(
      firstBox.x + firstBox.width / 2,
      firstBox.y + firstBox.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(
      lastBox.x + lastBox.width / 2,
      lastBox.y + lastBox.height / 2,
      { steps: 12 },
    );
    await page.mouse.up();
    const srcsAfter = await thumbs.evaluateAll((buttons) =>
      buttons.map(
        (button) => button.querySelector('img')?.getAttribute('src') ?? '',
      ),
    );
    expect(srcsAfter).toEqual([srcsBefore[1], srcsBefore[2], srcsBefore[0]]);

    // As URLs que o stub de imagens devolve são aleatórias e não
    // carregam o nome do arquivo: a ordem esperada sai das respostas
    // de upload, que chegam na ordem da faixa (b, c, a).
    const uploaded: Array<{ url: string; position: number }> = [];
    page.on('response', (response) => {
      const { pathname } = new URL(response.url());
      if (
        response.request().method() === 'POST' &&
        /\/posts\/[^/]+\/images$/.test(pathname)
      ) {
        response
          .json()
          .then((body: { url?: string; position?: number }) => {
            if (body?.url) {
              uploaded.push({
                url: body.url,
                position: body.position ?? uploaded.length,
              });
            }
          })
          .catch(() => undefined);
      }
    });

    await dialog.getByRole('button', { name: /^publicar$/i }).click();
    await expect(dialog).toBeHidden({ timeout: 30_000 });
    await expect(page.getByText(title)).toBeVisible();

    // A ordem persistida é a da faixa (b, c, a), conferida contra as
    // URLs que os uploads devolveram, ordenadas pela posição.
    await expect.poll(() => uploaded.length, { timeout: 10_000 }).toBe(3);
    const expectedUrls = [...uploaded]
      .sort((a, b) => a.position - b.position)
      .map((image) => image.url);
    const postsResponse = await fetch(
      `${API_URL}/posts?search=${encodeURIComponent(title)}`,
      { headers: { Cookie: author.cookieHeader } },
    );
    const feed = (await postsResponse.json()) as {
      content?: Array<{
        publicId?: string;
        images?: Array<{ url: string; position: number }>;
      }>;
    };
    const created = feed.content?.find((post) => post.publicId);
    expect(created?.images?.map((image) => image.url)).toEqual(expectedUrls);
    const publicId = created?.publicId;
    expect(publicId).toBeTruthy();

    // No feed, o carrossel mostra uma foto por vez, com bolinhas
    // de posição clicáveis e o selo numérico (sem setas laterais).
    const card = page.locator(`#post-${publicId}`);
    const activeDot = (scope: typeof card, n: number) =>
      expect(
        scope.getByRole('button', { name: new RegExp(`^foto ${n}$`, 'i') }),
      ).toHaveAttribute('aria-current', 'true');
    await activeDot(card, 1);
    await expect(card.getByText('1/3')).toBeVisible();
    await card.getByRole('button', { name: /^foto 2$/i }).click();
    await activeDot(card, 2);
    await expect(card.getByText('2/3')).toBeVisible();
    await card.getByRole('button', { name: /^foto 3$/i }).click();
    await activeDot(card, 3);
    await expect(card.getByText('3/3')).toBeVisible();
    await card.getByRole('button', { name: /^foto 2$/i }).click();
    await activeDot(card, 2);

    // Arrastar a foto para o lado também passa, sem abrir o post.
    await card.scrollIntoViewIfNeeded();
    const coverBox = await card
      .getByRole('button', { name: /abrir publicação/i })
      .boundingBox();
    if (!coverBox) throw new Error('capa do post sem caixa para arrastar');
    const coverY = coverBox.y + coverBox.height / 2;
    // Arrasto largo (70% da largura): o gesto do carrossel confirma
    // a troca ao cruzar metade da largura — parar exatamente no
    // limiar deixava o teste refém de arredondamento de pixel.
    await page.mouse.move(coverBox.x + coverBox.width * 0.85, coverY);
    await page.mouse.down();
    await page.mouse.move(coverBox.x + coverBox.width * 0.15, coverY, {
      steps: 12,
    });
    await page.mouse.up();
    await activeDot(card, 3);
    await expect(card.getByText('3/3')).toBeVisible();
    await expect(page.getByRole('dialog', { name: /publicação/i })).toHaveCount(
      0,
    );

    // Na publicação aberta, o mesmo carrossel em tamanho maior.
    await card.getByText(title).first().click();
    const detail = detailScope(page);
    await expect(detail).toBeVisible();
    await activeDot(detail, 1);
    await expect(detail.getByText('1/3')).toBeVisible();
    await detail.getByRole('button', { name: /^foto 2$/i }).click();
    await activeDot(detail, 2);
    await expect(detail.getByText('2/3')).toBeVisible();

    // No detalhe, a foto aparece inteira na moldura (contain, sem
    // corte) e a navegação é pelas bolinhas: 3 botões de foto.
    // Setas laterais: no detalhe clássico (celular), nenhuma; no
    // palco do PC (#1109), as duas setas de contorno sobre a foto
    // — e a leitura abaixo é feita na foto do meio (2 de 3), em
    // que anterior e próxima coexistem.
    const detailStyle = await detail.evaluate((root) => {
      const photos = [...root.querySelectorAll('img')].filter((img) =>
        (img.getAttribute('src') ?? '').includes('e2e-images'),
      );
      const buttons = [...root.querySelectorAll('button')];
      return {
        fits: photos.map((img) => getComputedStyle(img).objectFit),
        dots: buttons.filter((button) =>
          /^Foto \d+$/.test(button.getAttribute('aria-label') ?? ''),
        ).length,
        arrows: buttons.filter((button) =>
          /foto anterior|próxima foto/i.test(
            button.getAttribute('aria-label') ?? '',
          ),
        ).length,
      };
    });
    expect(detailStyle.fits.length).toBeGreaterThan(0);
    expect(detailStyle.fits.every((fit) => fit === 'contain')).toBe(true);
    expect(detailStyle.dots).toBe(3);
    expect(detailStyle.arrows).toBe(
      testInfo.project.name === 'mobile-chromium' ? 0 : 2,
    );
  });

  test('faixa de fotos do composer rola sozinha sem scroll lateral da página (#679)', async ({
    page,
  }) => {
    const author = await createConfirmedUser('faixa');
    await applySession(page, author);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/feed');
    await page
      .getByRole('button', { name: /criar publicação/i })
      .first()
      .click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel(/adicionar imagem/i).setInputFiles([
      { name: 'f1.png', mimeType: 'image/png', buffer: solidPng(220, 40, 40) },
      { name: 'f2.png', mimeType: 'image/png', buffer: solidPng(40, 180, 80) },
      { name: 'f3.png', mimeType: 'image/png', buffer: solidPng(40, 80, 220) },
      { name: 'f4.png', mimeType: 'image/png', buffer: solidPng(200, 180, 40) },
      { name: 'f5.png', mimeType: 'image/png', buffer: solidPng(120, 40, 200) },
    ]);
    // Anexar abre o editor (#1041): o "Avançar" joga a(s)
    // foto(s) na galeria do composer.
    const attachEditor = page.getByRole('dialog', { name: 'Editar fotos' });
    await attachEditor.getByRole('button', { name: 'Avançar' }).click();
    await expect(attachEditor).toBeHidden();
    await expect(dialog.getByText('5 fotos')).toBeVisible();

    // A página e o modal não ganham largura rolável; quem rola é a
    // faixa, por dentro.
    const metrics = await dialog.evaluate((root) => {
      const thumb = root.querySelector('button[aria-label^="Foto"]');
      const strip = thumb?.parentElement?.parentElement;
      const doc = document.documentElement;
      return {
        docScrollWidth: doc.scrollWidth,
        docClientWidth: doc.clientWidth,
        stripScrollWidth: strip?.scrollWidth ?? 0,
        stripClientWidth: strip?.clientWidth ?? 0,
      };
    });
    expect(metrics.docScrollWidth).toBeLessThanOrEqual(
      metrics.docClientWidth + 1,
    );
    expect(metrics.stripScrollWidth).toBeGreaterThan(metrics.stripClientWidth);
  });

  test('editar e excluir a própria publicação', async ({ page }) => {
    const author = await createConfirmedUser('editor');
    const id = await createDetailPost(author, {
      title: `Editar ${author.username}`,
      content: 'Texto antes da edição.',
    });
    await applySession(page, author);
    const dialog = await openPost(page, id);

    await dialog.getByRole('button', { name: /editar publicação/i }).click();
    const editor = page.getByRole('dialog', { name: /editar publicação/i });
    await editor
      .getByRole('textbox', { name: /^título$/i })
      .fill(`Editado ${author.username}`);
    await editor.getByRole('button', { name: /^salvar$/i }).click();
    await expect(
      page.getByText(`Editado ${author.username}`).first(),
    ).toBeVisible();

    await dialog.getByRole('button', { name: /excluir publicação/i }).click();
    // A confirmação abre POR CIMA do modal de detalhe (#688): o centro
    // do diálogo é o elemento atingível no ponto, não o detalhe atrás.
    const confirmOnTop = await page.evaluate(() => {
      const confirmDialog = document.getElementById('modal');
      if (!confirmDialog) return false;
      const rect = confirmDialog.getBoundingClientRect();
      const hit = document.elementFromPoint(
        rect.left + rect.width / 2,
        rect.top + rect.height / 2,
      );
      return !!hit && confirmDialog.contains(hit);
    });
    expect(confirmOnTop).toBe(true);
    await page.getByRole('button', { name: /^confirmar$/i }).click();
    await expect(page.getByText('Publicação removida').first()).toBeVisible();
  });

  test('excluir o próprio comentário pede confirmação no diálogo do produto', async ({
    page,
  }) => {
    const author = await createConfirmedUser('comentarista');
    const id = await createDetailPost(author, {
      title: `Comentários ${author.username}`,
      content: 'Publicação para excluir comentário.',
    });
    await applySession(page, author);
    const dialog = await openPost(page, id);

    const commentText = `Comentário de ${author.username} para apagar`;
    await dialog.getByLabel(/novo comentário/i).fill(commentText);
    const commentPosted = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.endsWith(`/posts/${id}/comments`) &&
        response.request().method() === 'POST',
      { timeout: 20_000 },
    );
    await dialog.getByRole('button', { name: /^comentar$/i }).click();
    expect((await commentPosted).status()).toBe(201);
    await expect(dialog.getByText(commentText)).toBeVisible({
      timeout: 20_000,
    });

    // Apagar abre o diálogo do produto (#637) e o comentário segue
    // na tela: nenhum DELETE sai antes do confirmar.
    await dialog.getByRole('button', { name: /apagar comentário/i }).click();
    const confirmDialog = page.getByRole('alertdialog', {
      name: /confirmar ação/i,
    });
    await expect(confirmDialog).toBeVisible();
    await expect(
      confirmDialog.getByText(/você está prestes a deletar esse comentário/i),
    ).toBeVisible();
    await expect(dialog.getByText(commentText)).toBeVisible();

    // Cancelar no diálogo mantém o comentário.
    await confirmDialog.getByRole('button', { name: /^cancelar$/i }).click();
    await expect(confirmDialog).toBeHidden();
    await expect(dialog.getByText(commentText)).toBeVisible();

    // Confirmar chama o DELETE e o comentário some da lista.
    const commentDeleted = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.includes(`/posts/${id}/comments/`) &&
        response.request().method() === 'DELETE',
      { timeout: 20_000 },
    );
    await dialog.getByRole('button', { name: /apagar comentário/i }).click();
    await page.getByRole('button', { name: /^confirmar$/i }).click();
    expect((await commentDeleted).status()).toBe(204);
    await expect(dialog.getByText(commentText)).toHaveCount(0);
  });

  // Regressão da #1011: apagar a raiz não pode sumir com o fio —
  // a raiz vira o placeholder da API (#803) e as respostas ficam
  // a um clique, na hora e depois de recarregar.
  test('excluir comentário com respostas mantém o placeholder e o fio acessível', async ({
    page,
  }, testInfo) => {
    const author = await createConfirmedUser('fio');
    const id = await createDetailPost(author, {
      title: `Fio ${author.username}`,
      content: 'Publicação para excluir comentário com respostas.',
    });
    await applySession(page, author);
    const dialog = await openPost(page, id);

    // No celular a resposta é escrita no composer principal (#693);
    // no desktop, no campo que abre dentro do comentário.
    const replyField = () =>
      testInfo.project.name === 'mobile-chromium'
        ? dialog.getByLabel('Nova resposta')
        : dialog.getByLabel(/responder comentário/i);

    const rootText = `Raiz de ${author.username} para apagar`;
    await dialog.getByLabel(/novo comentário/i).fill(rootText);
    const rootPosted = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.endsWith(`/posts/${id}/comments`) &&
        response.request().method() === 'POST',
      { timeout: 20_000 },
    );
    await dialog.getByRole('button', { name: /^comentar$/i }).click();
    const rootResponse = await rootPosted;
    expect(rootResponse.status()).toBe(201);
    const rootId = ((await rootResponse.json()) as { publicId: string })
      .publicId;
    await expect(dialog.getByText(rootText)).toBeVisible({
      timeout: 20_000,
    });

    // A resposta do próprio autor é quem sustenta o placeholder.
    await dialog
      .getByRole('button', { name: /^responder$/i })
      .first()
      .click();
    await replyField().fill('Resposta que sustenta o fio');
    const replyPosted = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.endsWith(`/posts/${id}/comments`) &&
        response.request().method() === 'POST',
      { timeout: 20_000 },
    );
    await dialog
      .getByRole('button', { name: /^responder$/i })
      .last()
      .click();
    expect((await replyPosted).status()).toBe(201);
    await expect(dialog.getByText('Resposta que sustenta o fio')).toBeVisible({
      timeout: 20_000,
    });

    // Apagar a raiz pelo diálogo do produto (#637).
    const rootBlock = dialog.locator(`[data-comment-id="${rootId}"]`);
    const commentDeleted = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.includes(`/posts/${id}/comments/`) &&
        response.request().method() === 'DELETE',
      { timeout: 20_000 },
    );
    await rootBlock.getByRole('button', { name: /apagar comentário/i }).click();
    await page.getByRole('button', { name: /^confirmar$/i }).click();
    expect((await commentDeleted).status()).toBe(204);

    // Sem recarregar: o texto da raiz some, o placeholder rotulado
    // fica e o fio abre pelo toggle "Respostas (1)".
    await expect(dialog.getByText(rootText)).toHaveCount(0);
    await expect(dialog.getByText('Comentário removido')).toBeVisible();
    const toggle = dialog.getByRole('button', { name: 'Ver respostas' });
    await expect(toggle).toContainText('Respostas (1)');
    await toggle.click();
    await expect(dialog.getByText('Resposta que sustenta o fio')).toBeVisible();

    // Recarregar traz o mesmo estado do servidor: placeholder + fio.
    await page.reload();
    const reopened = detailScope(page);
    await expect(reopened.getByText('Comentário removido')).toBeVisible({
      timeout: 20_000,
    });
    await reopened.getByRole('button', { name: 'Ver respostas' }).click();
    await expect(reopened.getByText('Resposta que sustenta o fio')).toBeVisible(
      { timeout: 20_000 },
    );
  });

  // @smoke: registrar reacao ja quebrou em producao sem a rede de
  // regressao pegar (jornada fora do smoke de PR); nao rebaixar.
  // Regressão da #280 — coberto por este teste (auditoria #734).
  test('reagir, comentar, responder em thread e mencionar @smoke', async ({
    page,
  }, testInfo) => {
    const author = await createConfirmedUser('dono');
    const visitor = await createConfirmedUser('visitante');
    const id = await createDetailPost(author, {
      title: `Interações ${author.username}`,
      content: 'Publicação para reações e comentários.',
    });

    await applySession(page, visitor);
    const dialog = await openPost(page, id);

    // No celular a resposta é escrita no composer principal (#693);
    // no desktop, no campo que abre dentro do comentário.
    const replyField = () =>
      testInfo.project.name === 'mobile-chromium'
        ? dialog.getByLabel('Nova resposta')
        : dialog.getByLabel(/responder comentário/i);

    const react = dialog.getByRole('button', { name: /reagir à publicação/i });
    // Espera a resposta da API: aria-pressed sozinho e otimista e
    // nao prova que a reacao registrou no servidor.
    const seen: string[] = [];
    page.on('response', (response) => {
      seen.push(
        `${response.request().method()} ${response.url()} ${response.status()}`,
      );
    });
    // Desde a #788 a reação sai em lote (POST /posts/reactions/batch,
    // flush de 10s): a resposta do lote é a prova de registro.
    const registered = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.endsWith('/posts/reactions/batch') &&
        response.request().method() === 'POST',
      { timeout: 30_000 },
    );
    await react.click();
    const response = await registered.catch(async () => {
      throw new Error(
        `Lote de reacao nao aconteceu; url=${page.url()} ` +
          `aria-pressed=${await react.getAttribute('aria-pressed').catch(() => '?')} ` +
          `respostas=${seen.slice(-15).join(' | ')}`,
      );
    });
    expect(response.status()).toBe(200);
    // Com a reacao aplicada o rotulo vira "Remover reacao".
    await expect(
      dialog.getByRole('button', { name: /remover reação/i }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(
      page.getByText(/não foi possível registrar a reação/i),
    ).toHaveCount(0);

    // Persiste apos recarregar: reacao vem do servidor, nao do
    // estado otimista da tela.
    await page.reload();
    const reopened = detailScope(page);
    await expect(reopened).toBeVisible();
    await expect(
      reopened.getByRole('button', { name: /remover reação/i }),
    ).toHaveAttribute('aria-pressed', 'true');

    const commentText = `Comentário de ${visitor.username} para @${author.username}`;
    // Composer em barra única: o enviar é um ícone e fica desabilitado
    // sem texto nem anexo.
    await expect(
      dialog.getByRole('button', { name: /^comentar$/i }),
    ).toBeDisabled();
    await dialog.getByLabel(/novo comentário/i).fill(commentText);
    const commentPosted = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.endsWith(`/posts/${id}/comments`) &&
        response.request().method() === 'POST',
      { timeout: 20_000 },
    );
    await dialog.getByRole('button', { name: /^comentar$/i }).click();
    expect((await commentPosted).status()).toBe(201);
    // A menção vira link e parte o texto em nós; casa pelo trecho inicial.
    await expect(
      dialog.getByText(new RegExp(`Comentário de ${visitor.username}`)),
    ).toBeVisible({ timeout: 20_000 });

    // Resposta em thread com imagem pelo mesmo anexo do comentário.
    await dialog
      .getByRole('button', { name: /^responder$/i })
      .first()
      .click();
    await replyField().fill('Resposta na thread E2E');
    await dialog.getByLabel(/anexar imagem ou gif à resposta/i).setInputFiles({
      name: 'resposta.png',
      mimeType: 'image/png',
      buffer: solidPng(),
    });
    // Anexar abre o editor (#1041): o "Avançar" joga a(s)
    // foto(s) na galeria do composer.
    const attachEditor = page.getByRole('dialog', { name: 'Editar fotos' });
    await attachEditor.getByRole('button', { name: 'Avançar' }).click();
    await expect(attachEditor).toBeHidden();
    await expect(
      dialog.getByAltText(/pré-visualização do anexo/i),
    ).toBeVisible();
    const replyPosted = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.endsWith(`/posts/${id}/comments`) &&
        response.request().method() === 'POST',
      { timeout: 20_000 },
    );
    await dialog
      .getByRole('button', { name: /^responder$/i })
      .last()
      .click();
    expect((await replyPosted).status()).toBe(201);
    await expect(dialog.getByText('Resposta na thread E2E')).toBeVisible({
      timeout: 20_000,
    });
    await expect(dialog.getByAltText('Imagem do comentário')).toBeVisible({
      timeout: 20_000,
    });

    // Responder a uma resposta: o composer abre no mesmo nível, com
    // o contexto de quem se responde, e a resposta nova entra como
    // irmã no mesmo fio (#607) — sem aninhar um nível novo. Com o
    // controle único (#730), a raiz virou "Responder (1)" e o único
    // /^responder$/ restante é o da própria resposta.
    await dialog
      .getByRole('button', { name: /^responder$/i })
      .first()
      .click();
    await expect(dialog.getByText(/respondendo a @/i)).toBeVisible();
    // No celular, enquanto a resposta está aberta o menu inferior
    // fica escondido e não volta por cima do campo (#1156, decisão
    // de 2026-12-31). A medição é geométrica, direto no DOM: com o
    // campo de resposta focado, a barra nem é renderizada (ela some
    // com campo de texto focado, para não disputar com o teclado) e
    // a barra da casca do post não entra na árvore de
    // acessibilidade — as medições por papel esperavam para sempre
    // um elemento que não existe nesse estado. O que a decisão
    // pede é que nenhuma barra inferior esteja dentro da tela:
    // fora do DOM ou traduzida para além da borda, as duas formas
    // valem; quem prova que a barra existe e recolhe no uso normal
    // é a suíte de navegação do celular.
    if (testInfo.project.name === 'mobile-chromium') {
      await expect
        .poll(
          async () =>
            page.evaluate(() => {
              const bars = Array.from(
                document.querySelectorAll(
                  'nav[aria-label="Navegação inferior"]',
                ),
              );
              const boxes = bars
                .map((el) => el.getBoundingClientRect())
                .filter((rect) => rect.width > 0 && rect.height > 0);
              return boxes.every((rect) => rect.top >= window.innerHeight);
            }),
          { timeout: 10_000 },
        )
        .toBe(true);
    }
    await replyField().fill('Resposta da resposta E2E');
    const secondReplyPosted = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.endsWith(`/posts/${id}/comments`) &&
        response.request().method() === 'POST',
      { timeout: 20_000 },
    );
    await dialog
      .getByRole('button', { name: /^responder$/i })
      .last()
      .click();
    expect((await secondReplyPosted).status()).toBe(201);
    await expect(dialog.getByText('Resposta da resposta E2E')).toBeVisible({
      timeout: 20_000,
    });

    // Persiste apos recarregar: as respostas e a imagem vem do
    // servidor. O fio abre pelo controle único "Responder (N)"
    // (#730) e mostra tudo no mesmo nível (#607).
    await page.reload();
    const afterReload = detailScope(page);
    await expect(afterReload).toBeVisible({ timeout: 20_000 });
    await afterReload.getByRole('button', { name: 'Responder (2)' }).click();
    await expect(afterReload.getByText('Resposta na thread E2E')).toBeVisible({
      timeout: 20_000,
    });
    await expect(afterReload.getByText('Resposta da resposta E2E')).toBeVisible(
      { timeout: 20_000 },
    );
    await expect(afterReload.getByAltText('Imagem do comentário')).toBeVisible({
      timeout: 20_000,
    });
  });

  test('no celular, responder usa só o composer principal, com a faixa do respondido (#693)', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'mobile-chromium',
      'no desktop a resposta abre dentro do comentário',
    );
    const author = await createConfirmedUser('autor');
    const visitor = await createConfirmedUser('visitante');
    const id = await createPostViaApi(author, {
      title: `Resposta no celular ${author.username}`,
      content: 'Publicação para responder pelo composer principal.',
    });

    await applySession(page, visitor);
    const dialog = await openPost(page, id);

    // Comenta pelo composer principal.
    await dialog
      .getByLabel('Novo comentário')
      .fill(`Comentário de ${visitor.username}`);
    await dialog.getByRole('button', { name: /^comentar$/i }).click();
    const commentBlock = dialog
      .locator('[data-comment-id]')
      .filter({ hasText: `Comentário de ${visitor.username}` })
      .first();
    await expect(commentBlock).toBeVisible({ timeout: 20_000 });

    // Responder NÃO abre um segundo campo: o principal vira o da
    // resposta, com a faixa de quem está sendo respondido.
    await commentBlock.getByRole('button', { name: 'Responder' }).click();
    await expect(dialog.getByLabel('Responder comentário')).toHaveCount(0);
    await expect(dialog.getByText(/respondendo a/i)).toBeVisible();
    const replyField = dialog.getByLabel('Nova resposta');
    await expect(replyField).toBeVisible();
    await replyField.fill('Resposta pelo composer principal');
    await dialog.getByRole('button', { name: /^responder$/i }).click();

    await expect(
      dialog.getByText('Resposta pelo composer principal'),
    ).toBeVisible({ timeout: 20_000 });
    // Enviou: a faixa some e o campo volta a ser comentário novo.
    await expect(dialog.getByText(/respondendo a/i)).toHaveCount(0);
    await expect(dialog.getByLabel('Novo comentário')).toBeVisible();
  });

  test('no celular, responder no feed (sem abrir o post) abre o campo no próprio comentário (#730)', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'mobile-chromium',
      'no desktop a resposta sempre abriu no comentário',
    );
    const author = await createConfirmedUser('autorfeed');
    const visitor = await createConfirmedUser('visitantefeed');
    const title = `Responder no feed ${author.username}`;
    await createPostViaApi(author, {
      title,
      content: 'Publicação para responder sem abrir o post.',
    });

    await applySession(page, visitor);
    await page.goto('/feed?scope=general');
    const card = page.locator('article', { hasText: title });
    await expect(card).toBeVisible({ timeout: 20_000 });

    // Expande os comentários no próprio card (sem abrir o post) e
    // comenta pelo composer da seção.
    await card.getByRole('button', { name: /comentários/i }).click();
    await card.getByLabel('Novo comentário').fill('Comentário no feed E2E');
    await card.getByRole('button', { name: /^comentar$/i }).click();
    const commentBlock = card
      .locator('[data-comment-id]', { hasText: 'Comentário no feed E2E' })
      .first();
    await expect(commentBlock).toBeVisible({ timeout: 20_000 });

    // Responder abre o campo dentro do comentário: o composer da
    // seção NÃO vira campo de resposta fora do post aberto.
    await commentBlock.getByRole('button', { name: 'Responder' }).click();
    await expect(card.getByLabel('Responder comentário')).toBeVisible();
    await expect(card.getByLabel('Nova resposta')).toHaveCount(0);
    await expect(card.getByLabel('Novo comentário')).toBeVisible();
  });
});

test.describe('scroll infinito do feed (#468)', () => {
  // Regressão da #171 — coberto por este teste (auditoria #734).
  test('rolar até o fim carrega a página seguinte sem clicar em Carregar mais', async ({
    page,
  }) => {
    const author = await createConfirmedUser('scroll');
    // Página do feed tem 20 itens: o post mais antigo deste autor só
    // aparece quando a página seguinte carrega sozinha pela sentinela.
    const oldestTitle = `Rolagem 01 ${author.username}`;
    const newestTitle = `Rolagem 21 ${author.username}`;
    for (let i = 1; i <= 21; i += 1) {
      await createPostViaApi(author, {
        title: `Rolagem ${String(i).padStart(2, '0')} ${author.username}`,
        content: 'Conteúdo da rolagem infinita.',
      });
    }
    await page.goto('/feed?scope=general');
    await expect(page.getByText(newestTitle)).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText(oldestTitle)).toHaveCount(0);
    // Rola até a sentinela quantas páginas forem precisas (testes em
    // paralelo podem empurrar o post para além da segunda página).
    for (let attempt = 0; attempt < 5; attempt += 1) {
      if ((await page.getByText(oldestTitle).count()) > 0) break;
      await page
        .getByRole('button', { name: /carregar mais/i })
        .scrollIntoViewIfNeeded()
        .catch(() => undefined);
      await page.waitForTimeout(800);
    }
    await expect(page.getByText(oldestTitle)).toBeVisible({
      timeout: 20_000,
    });
  });
});

test.describe('divisão entre posts e comentário em destaque (#361)', () => {
  test('dois posts no feed são separados por faixa e o comentário em destaque aparece recuado', async ({
    page,
  }) => {
    const author = await createConfirmedUser('divisor');
    const first = await createPostViaApi(author, {
      title: `Primeiro post ${author.username}`,
      content: 'Primeiro conteúdo.',
    });
    await createPostViaApi(author, {
      title: `Segundo post ${author.username}`,
      content: 'Segundo conteúdo.',
    });
    await page.goto('/feed?scope=general');
    const articles = page.locator('article');
    await expect(articles.first()).toBeVisible({ timeout: 20_000 });
    const borderWidth = await articles
      .first()
      .evaluate((el) => getComputedStyle(el).borderBottomWidth);
    expect(borderWidth).toBe('8px');
    void first;
  });
});

test.describe('reação Engraçado (#372)', () => {
  test('bandeja oferece Engraçado em emoji e o contador empilha os tipos', async ({
    page,
  }) => {
    const author = await createConfirmedUser('engracado');
    const id = await createDetailPost(author, {
      title: `Post engraçado ${author.username}`,
      content: 'Conteúdo para rir.',
    });
    await applySession(page, author);
    const dialog = await openPost(page, id);
    const react = dialog.getByRole('button', { name: /reagir à publicação/i });
    await react.hover();
    const funny = dialog.getByRole('button', { name: /engraçado/i });
    await expect(funny).toBeVisible();
    await expect(funny).toContainText('😂');
    const registered = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.endsWith('/posts/reactions/batch') &&
        response.request().method() === 'POST',
      { timeout: 30_000 },
    );
    await funny.click();
    expect((await registered).status()).toBe(200);
  });
});

test.describe('resumo de reações ao remover (#429)', () => {
  test('remover a reação tira o emoji dela do contador empilhado', async ({
    page,
  }) => {
    const author = await createConfirmedUser('resumo');
    const id = await createDetailPost(author, {
      title: `Post resumo ${author.username}`,
      content: 'Conteúdo para resumir reações.',
    });
    await applySession(page, author);
    const dialog = await openPost(page, id);
    const summary = dialog.getByRole('img', { name: /reações:/i });

    const react = dialog.getByRole('button', { name: /reagir à publicação/i });
    await react.hover();
    const clap = dialog.getByRole('button', { name: /aplaudir/i });
    await expect(clap).toBeVisible();
    const registered = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.endsWith('/posts/reactions/batch') &&
        response.request().method() === 'POST',
      { timeout: 30_000 },
    );
    await clap.click();
    expect((await registered).status()).toBe(200);
    await expect(summary).toHaveAttribute('aria-label', /aplaudir/i);

    const removed = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.endsWith('/posts/reactions/batch') &&
        response.request().method() === 'POST',
      { timeout: 30_000 },
    );
    await dialog.getByRole('button', { name: /remover reação/i }).click();
    expect((await removed).status()).toBe(200);
    // Sem nenhuma reação restante, o resumo some — o emoji removido
    // não continua ao lado do contador.
    await expect(summary).toHaveCount(0);
  });
});

test.describe('reações em lote (#788)', () => {
  test('rajada de cliques vira um lote só, sem esperar a rede', async ({
    page,
  }) => {
    const author = await createConfirmedUser('lote788');
    const id = await createDetailPost(author, {
      title: `Post do lote ${author.username}`,
      content: 'Publicação para a rajada de reações.',
    });

    // O lote é segurado na rede: os cliques precisam pintar e
    // colapsar sem nenhuma resposta — e sair num pedido só, com o
    // estado final (o aplauso), não um pedido por clique.
    type BatchBody = {
      items: Array<{
        target: string;
        id: string;
        type: string | null;
      }>;
    };
    const batches: BatchBody[] = [];
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route('**/posts/reactions/batch', async (route) => {
      const body = route.request().postDataJSON() as BatchBody;
      batches.push(body);
      await gate;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          results: body.items.map((item) => ({
            target: item.target,
            id: item.id,
            status: 'APPLIED',
            reactionCount: item.type ? 1 : 0,
            type: item.type,
            reactionSummary: item.type ? [{ emoji: item.type, count: 1 }] : [],
          })),
        }),
      });
    });

    await applySession(page, author);
    const dialog = await openPost(page, id);
    const react = dialog.getByRole('button', { name: /reagir à publicação/i });
    await react.click();
    await expect(react).toHaveAttribute('aria-pressed', 'true');
    await react.hover();
    await dialog.getByRole('menuitem', { name: /aplaudir/i }).click();

    // O flush (10s) sai com os dois gestos já colapsados.
    await expect.poll(() => batches.length, { timeout: 20_000 }).toBe(1);
    expect(batches[0].items).toHaveLength(1);
    expect(batches[0].items[0].type).toBe('\u{1F44F}');

    release();
    await expect(
      dialog.getByRole('button', { name: /remover reação/i }),
    ).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('reação com um toque e descarte sem tela branca (#830)', () => {
  test('um toque só reage, sem abrir a bandeja no meio do toque', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'mobile-chromium',
      'a sequência de toque é do celular',
    );
    const author = await createConfirmedUser('toque830');
    const id = await createPostViaApi(author, {
      title: `Post do toque ${author.username}`,
      content: 'Publicação para o toque único.',
    });
    await applySession(page, author);
    const dialog = await openPost(page, id);
    // O nome acessível muda com o estado ("Remover reação, …" após
    // reagir): o localizador cobre os dois nomes.
    const react = dialog.getByRole('button', {
      name: /reagir à publicação|remover reação/i,
    });
    // No Safari iOS, o mouseenter/foco sintéticos do toque abriam a
    // bandeja sob o dedo e o navegador engolia o click: o 1º toque
    // não reagia, só o 2º (#830). Um toque curto tem que reagir de
    // primeira — e a bandeja continua sendo do toque longo.
    await react.tap();
    await expect(react).toHaveAttribute('aria-pressed', 'true');
    await expect(dialog.getByRole('menu')).toHaveCount(0);
  });

  test('rajada de toques com descarte STALE reverte e a página não quebra', async ({
    page,
  }) => {
    const author = await createConfirmedUser('rajada830');
    const id = await createDetailPost(author, {
      title: `Post da rajada ${author.username}`,
      content: 'Publicação para a rajada de reações.',
    });

    // O primeiro lote volta descartado (STALE — o reenvio do item
    // após o keepalive do pagehide é descartado pelo carimbo); os
    // seguintes aplicam. Era a reversão desse descarte, com o post
    // nascido do cache do feed, que prendia a tela no loop de
    // adoção do eco e derrubava a página em branco (#830).
    let calls = 0;
    await page.route('**/posts/reactions/batch', async (route) => {
      calls += 1;
      const body = route.request().postDataJSON() as {
        items: Array<{ target: string; id: string; type: string | null }>;
      };
      const stale = calls === 1;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          results: body.items.map((item) =>
            stale
              ? {
                  target: item.target,
                  id: item.id,
                  status: 'DISCARDED',
                  code: 'STALE',
                }
              : {
                  target: item.target,
                  id: item.id,
                  status: 'APPLIED',
                  reactionCount: item.type ? 1 : 0,
                  type: item.type,
                  reactionSummary: item.type
                    ? [{ emoji: item.type, count: 1 }]
                    : [],
                },
          ),
        }),
      });
    });

    await applySession(page, author);
    const dialog = await openPost(page, id);
    const react = dialog.getByRole('button', {
      name: /reagir à publicação|remover reação/i,
    });

    // Rajada: aplica, desfaz e reaplica em sequência rápida; o gesto
    // final (curtido) é o que fica pendente para o flush.
    await react.click();
    await react.click();
    await react.click();
    await expect(react).toHaveAttribute('aria-pressed', 'true');

    // O flush sai, o servidor descarta (STALE) e a fila reverte em
    // silêncio: a reação apaga e a página continua de pé.
    await expect
      .poll(() => calls, { timeout: 20_000 })
      .toBeGreaterThanOrEqual(1);
    await expect(react).toHaveAttribute('aria-pressed', 'false', {
      timeout: 10_000,
    });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/post da rajada/i)).toBeVisible();

    // E reagir de novo funciona: o segundo lote aplica e assenta.
    await react.click();
    await expect
      .poll(() => calls, { timeout: 20_000 })
      .toBeGreaterThanOrEqual(2);
    await expect(
      dialog.getByRole('button', { name: /remover reação/i }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(dialog).toBeVisible();
  });
});

test.describe('reação com qualquer emoji (#854)', () => {
  test('picker aplica emoji fora dos clássicos e o "quem reagiu" filtra por grupo', async ({
    page,
  }) => {
    const author = await createConfirmedUser('autor854');
    const visitor = await createConfirmedUser('visita854');
    const id = await createDetailPost(author, {
      title: `Post do emoji livre ${author.username}`,
      content: 'Publicação para reagir com qualquer emoji.',
    });

    // O visitante reage com o coração via API: o post já nasce com
    // um grupo no resumo quando o autor abre.
    const visitorReact = await fetch(`${API_URL}/posts/reactions/batch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: visitor.cookieHeader,
      },
      body: JSON.stringify({
        items: [
          {
            target: 'POST',
            id,
            type: '\u2764\uFE0F',
            at: Date.now(),
          },
        ],
      }),
    });
    expect(visitorReact.ok).toBeTruthy();

    await applySession(page, author);
    const dialog = await openPost(page, id);
    const react = dialog.getByRole('button', {
      name: /reagir à publicação|remover reação/i,
    });

    // Bandeja → "+" → picker: buscar "fogo" e escolher o 🔥, que
    // não está entre os 5 clássicos.
    const batchSent = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.endsWith('/posts/reactions/batch') &&
        response.request().method() === 'POST',
      { timeout: 30_000 },
    );
    await react.hover();
    await dialog.getByRole('menuitem', { name: /mais emojis/i }).click();
    const picker = page.getByRole('dialog', { name: /escolher emoji/i });
    await expect(picker).toBeVisible();
    await picker.getByLabel(/buscar emoji/i).fill('fogo');
    await picker.getByRole('button', { name: /reagir com fogo/i }).click();
    // O botão passa a mostrar o MEU emoji, não o coração padrão.
    await expect(react).toHaveAttribute('aria-pressed', 'true');
    await expect(react).toContainText('\u{1F525}');
    expect((await batchSent).status()).toBe(200);

    // O 🔥 vira o primeiro recente da bandeja.
    await react.hover();
    await expect(
      dialog.getByRole('menuitem', { name: /reagir com 🔥/i }),
    ).toBeVisible();

    // "Quem reagiu": chips por grupo com a contagem cheia; filtrar
    // pelo 🔥 deixa só quem reagiu com ele.
    await dialog.getByRole('button', { name: /ver quem reagiu/i }).click();
    const sheet = page.getByRole('dialog', { name: /^reações$/i });
    await expect(sheet.getByRole('button', { name: /todos 2/i })).toBeVisible();
    await expect(sheet.getByText(visitor.fullName)).toBeVisible();
    await expect(sheet.getByText(author.fullName)).toBeVisible();
    await sheet.locator('button', { hasText: '\u{1F525}' }).click();
    await expect(sheet.getByText(author.fullName)).toBeVisible();
    await expect(sheet.getByText(visitor.fullName)).toHaveCount(0);
  });
});

test.describe('folha de reações responsiva (#894)', () => {
  const HEART = '\u2764\uFE0F';
  const FIRE = '\u{1F525}';

  async function seedReactedPost(page: Page, suffix: string) {
    const author = await createConfirmedUser(`autor${suffix}`);
    const visitor = await createConfirmedUser(`visita${suffix}`);
    const id = await createDetailPost(author, {
      title: `Post da folha responsiva ${author.username}`,
      content: 'Publicação para a folha de reações.',
    });
    // Uma reação real do visitante: é ela que faz o botão "ver quem
    // reagiu" existir na publicação.
    const visitorReact = await fetch(`${API_URL}/posts/reactions/batch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: visitor.cookieHeader,
      },
      body: JSON.stringify({
        items: [{ target: 'POST', id, type: HEART, at: Date.now() }],
      }),
    });
    expect(visitorReact.ok).toBeTruthy();
    await applySession(page, author);
    return { author, visitor, id };
  }

  test('abertura mostra o esqueleto enquanto a lista não chega @smoke', async ({
    page,
  }) => {
    const { visitor, id } = await seedReactedPost(page, '894a');

    // Segura TODAS as leituras da lista até o teste liberar: a folha
    // abre sem dado nenhum, que é quando o esqueleto aparece.
    let releaseList!: () => void;
    const listHeld = new Promise<void>((resolve) => {
      releaseList = resolve;
    });
    await page.route(/\/posts\/[^/]+\/reactions(\?|$)/, async (route) => {
      if (route.request().method() !== 'GET') return route.continue();
      await listHeld;
      return route.continue();
    });

    const dialog = await openPost(page, id);
    await dialog.getByRole('button', { name: /ver quem reagiu/i }).click();
    const sheet = page.getByRole('dialog', { name: /^reações$/i });
    // O marcador do esqueleto é o status visualmente oculto da casa
    // (role=status com o texto; status não tem nome acessível pelo
    // conteúdo, então a busca é pelo papel + texto, como nos testes
    // unitários dos skeletons).
    await expect(sheet.getByRole('status')).toHaveText(/carregando reações/i);
    await expect(sheet.getByText('Carregando...')).toHaveCount(0);

    releaseList();
    await expect(sheet.getByText(visitor.fullName)).toBeVisible();
  });

  test('trocar de chip mantém a lista visível enquanto o grupo carrega @smoke', async ({
    page,
  }) => {
    const { id } = await seedReactedPost(page, '894b');

    const groups = [
      { emoji: HEART, count: 1 },
      { emoji: FIRE, count: 1 },
    ];
    const ana = {
      user: {
        publicId: 'pessoa-ana-894',
        username: 'ana894',
        fullName: 'Ana Reagente',
        email: '',
      },
      emoji: HEART,
      createdAt: '2026-12-27T10:00:00.000Z',
    };
    const bia = {
      user: {
        publicId: 'pessoa-bia-894',
        username: 'bia894',
        fullName: 'Bia Reagente',
        email: '',
      },
      emoji: FIRE,
      createdAt: '2026-12-27T10:00:00.000Z',
    };

    // As leituras da lista são respondidas pela rota: a página 1 do
    // "Todos" declara próximo cursor (lista incompleta de propósito,
    // para a troca de chip ir ao servidor) e a página seguinte fica
    // segurada — a lista nunca se completa durante o teste. O filtro
    // por grupo também fica segurado até o teste liberar.
    let releaseFiltered!: () => void;
    const filteredHeld = new Promise<void>((resolve) => {
      releaseFiltered = resolve;
    });
    let releaseCursor!: () => void;
    const cursorHeld = new Promise<void>((resolve) => {
      releaseCursor = resolve;
    });
    await page.route(/\/posts\/[^/]+\/reactions(\?|$)/, async (route) => {
      if (route.request().method() !== 'GET') return route.continue();
      const url = new URL(route.request().url());
      if (url.searchParams.get('type')) {
        await filteredHeld;
        return route.fulfill({
          json: { items: [bia], nextCursor: null, groups, total: 2 },
        });
      }
      if (url.searchParams.get('cursor')) {
        await cursorHeld;
        return route.fulfill({
          json: { items: [], nextCursor: null, groups, total: 2 },
        });
      }
      return route.fulfill({
        json: {
          items: [ana, bia],
          nextCursor: 'proxima',
          groups,
          total: 2,
        },
      });
    });

    const dialog = await openPost(page, id);
    await dialog.getByRole('button', { name: /ver quem reagiu/i }).click();
    const sheet = page.getByRole('dialog', { name: /^reações$/i });
    await expect(sheet.getByText('Ana Reagente')).toBeVisible();
    await expect(sheet.getByText('Bia Reagente')).toBeVisible();

    await sheet.locator('button', { hasText: FIRE }).click();
    // O grupo ainda não respondeu: a lista anterior continua na tela.
    await expect(sheet.getByText('Ana Reagente')).toBeVisible();
    await expect(sheet.getByText('Bia Reagente')).toBeVisible();

    releaseFiltered();
    await expect(sheet.getByText('Ana Reagente')).toHaveCount(0);
    await expect(sheet.getByText('Bia Reagente')).toBeVisible();
    releaseCursor();
  });
});

test.describe('linha de ações do comentário no celular (#643)', () => {
  test('resposta própria reagida mantém reação, Responder, Editar e Apagar numa linha só', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'mobile-chromium',
      'a quebra da linha de ações é do layout de celular',
    );
    const author = await createConfirmedUser('autor643');
    const visitor = await createConfirmedUser('visita643');
    const id = await createPostViaApi(author, {
      title: `Ações no celular ${author.username}`,
      content: 'Publicação para a linha de ações dos comentários.',
    });

    // O visitante comenta e responde ao próprio comentário: a
    // resposta é dele, então a linha dela é a mais cheia (Editar e
    // Apagar presentes).
    await applySession(page, visitor);
    const dialog = await openPost(page, id);
    await dialog.getByLabel(/novo comentário/i).fill('Comentário raiz 643');
    await dialog.getByRole('button', { name: /^comentar$/i }).click();
    await expect(dialog.getByText('Comentário raiz 643')).toBeVisible({
      timeout: 20_000,
    });
    await dialog
      .getByRole('button', { name: /^responder$/i })
      .first()
      .click();
    await dialog
      .getByLabel(/responder comentário/i)
      .fill('Resposta própria 643');
    const replyPosted = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.endsWith(`/posts/${id}/comments`) &&
        response.request().method() === 'POST',
      { timeout: 20_000 },
    );
    await dialog
      .getByRole('button', { name: /^responder$/i })
      .last()
      .click();
    expect((await replyPosted).status()).toBe(201);
    await expect(dialog.getByText('Resposta própria 643')).toBeVisible({
      timeout: 20_000,
    });

    // O autor reage à resposta: com o contador, a linha fica ainda
    // mais larga — é o caso que jogava a lixeira para baixo.
    await applySession(page, author);
    const authorDialog = await openPost(page, id);
    await authorDialog.getByRole('button', { name: 'Responder (1)' }).click();
    const replyForAuthor = authorDialog
      .locator('[data-comment-id]', { hasText: 'Resposta própria 643' })
      .last();
    const reacted = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.endsWith('/posts/reactions/batch') &&
        response.request().method() === 'POST',
      { timeout: 30_000 },
    );
    await replyForAuthor
      .getByRole('button', { name: /reagir ao comentário/i })
      .click();
    expect((await reacted).status()).toBe(200);

    // De volta como dono da resposta: os quatro itens dividem a
    // mesma linha (mesma altura na tela, sem quebra).
    await applySession(page, visitor);
    const mine = await openPost(page, id);
    await mine.getByRole('button', { name: 'Responder (1)' }).click();
    const reply = mine
      .locator('[data-comment-id]', { hasText: 'Resposta própria 643' })
      .last();
    const names = [
      /reagir ao comentário/i,
      /^responder$/i,
      /editar comentário/i,
      /apagar comentário/i,
    ];
    const tops: number[] = [];
    for (const name of names) {
      const box = await reply.getByRole('button', { name }).boundingBox();
      expect(box).not.toBeNull();
      tops.push(box!.y);
    }
    for (const top of tops) {
      expect(Math.abs(top - tops[0])).toBeLessThanOrEqual(2);
    }
  });
});

test.describe('carrossel: arrasto parcial troca, arrasto curto volta (#845)', () => {
  async function createGalleryPost(page: Page, label: string) {
    const author = await createConfirmedUser(label);
    await applySession(page, author);
    const title = `Galeria ${label} ${author.username}`;
    await page.goto('/feed');
    await page
      .getByRole('button', { name: /criar publicação/i })
      .first()
      .click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: /^título$/i }).fill(title);
    await dialog
      .getByLabel(/conteúdo da publicação/i)
      .fill('Publicação com três fotos para o arrasto do carrossel.');
    await dialog.getByLabel(/adicionar imagem/i).setInputFiles([
      {
        name: 'foto-a.png',
        mimeType: 'image/png',
        buffer: solidPng(220, 40, 40),
      },
      {
        name: 'foto-b.png',
        mimeType: 'image/png',
        buffer: solidPng(40, 180, 80),
      },
      {
        name: 'foto-c.png',
        mimeType: 'image/png',
        buffer: solidPng(40, 80, 220),
      },
    ]);
    // Anexar abre o editor (#1041): o "Avançar" joga a(s)
    // foto(s) na galeria do composer.
    const attachEditor = page.getByRole('dialog', { name: 'Editar fotos' });
    await attachEditor.getByRole('button', { name: 'Avançar' }).click();
    await expect(attachEditor).toBeHidden();
    await dialog.getByRole('button', { name: /^publicar$/i }).click();
    await expect(dialog).toBeHidden({ timeout: 30_000 });
    await expect(page.getByText(title)).toBeVisible();

    const postsResponse = await fetch(
      `${API_URL}/posts?search=${encodeURIComponent(title)}`,
      { headers: { Cookie: author.cookieHeader } },
    );
    const feed = (await postsResponse.json()) as {
      content?: Array<{ publicId?: string }>;
    };
    const publicId = feed.content?.find((post) => post.publicId)?.publicId;
    expect(publicId).toBeTruthy();
    return { card: page.locator(`#post-${publicId}`), title };
  }

  function activeDot(scope: Locator, n: number) {
    return expect(
      scope.getByRole('button', { name: new RegExp(`^foto ${n}$`, 'i') }),
    ).toHaveAttribute('aria-current', 'true');
  }

  /**
   * Um passo do gesto sintético: em que fração da largura o
   * ponteiro está e em que instante (ms) ele chega lá. Os
   * instantes são constantes do teste, carimbadas em cada
   * evento: a decisão do carrossel lê distância e velocidade
   * final dos carimbos (#845), então o relógio real não pode
   * participar. Com page.mouse, a entrega dos eventos sob a
   * carga do CI comprimia ou espalhava os tempos e o mesmo
   * gesto saía ora como flick, ora como arrasto lento (#1152).
   */
  type DragStep = { ratio: number; atMs: number };

  type DragBox = { x: number; y: number; width: number; height: number };

  type DragSpan = { fromRatio: number; toRatio: number };

  /**
   * Despacha o gesto inteiro (pressionar, mover, soltar e o
   * clique que o navegador dispara ao soltar) diretamente no
   * elemento do carrossel, de uma vez: nenhum evento espera o
   * relógio. O carimbo controlado entra como propriedade do
   * evento porque o Chromium ignora o timeStamp passado ao
   * construtor de PointerEvent.
   */
  async function dispatchDrag(
    target: Locator,
    box: DragBox,
    steps: DragStep[],
  ) {
    const y = box.y + box.height / 2;
    const events = steps.map((step, index) => ({
      type:
        index === 0
          ? 'pointerdown'
          : index === steps.length - 1
            ? 'pointerup'
            : 'pointermove',
      x: box.x + box.width * step.ratio,
      y,
      atMs: step.atMs,
    }));
    await target.evaluate((element, gesture) => {
      for (const item of gesture) {
        const event = new PointerEvent(item.type, {
          bubbles: true,
          cancelable: true,
          composed: true,
          pointerId: 7,
          pointerType: 'mouse',
          isPrimary: true,
          button: item.type === 'pointermove' ? -1 : 0,
          buttons: item.type === 'pointerup' ? 0 : 1,
          clientX: item.x,
          clientY: item.y,
        });
        Object.defineProperty(event, 'timeStamp', { value: item.atMs });
        element.dispatchEvent(event);
      }
      const last = gesture[gesture.length - 1];
      element.dispatchEvent(
        new MouseEvent('click', {
          bubbles: true,
          cancelable: true,
          composed: true,
          clientX: last.x,
          clientY: last.y,
        }),
      );
    }, events);
  }

  /** Passos igualmente espaçados entre as duas frações, com a soltura um passo depois do último movimento. */
  function dragSteps(
    span: DragSpan,
    timing: { moves: number; stepMs: number; baseMs: number },
  ): DragStep[] {
    const steps: DragStep[] = [{ ratio: span.fromRatio, atMs: timing.baseMs }];
    for (let i = 1; i <= timing.moves; i++) {
      steps.push({
        ratio:
          span.fromRatio + ((span.toRatio - span.fromRatio) * i) / timing.moves,
        atMs: timing.baseMs + i * timing.stepMs,
      });
    }
    steps.push({
      ratio: span.toRatio,
      atMs: timing.baseMs + (timing.moves + 1) * timing.stepMs,
    });
    return steps;
  }

  /**
   * Arrasto que troca de foto pela distância: o deslocamento
   * passa do limiar de 25% da largura (#845), o que já basta
   * para trocar; a velocidade do trecho final tem o mesmo
   * sinal do deslocamento, então as duas regras do componente
   * nunca discordam e o resultado não depende dela.
   */
  async function swipeAcross(target: Locator, box: DragBox, span: DragSpan) {
    await dispatchDrag(
      target,
      box,
      dragSteps(span, { moves: 4, stepMs: 50, baseMs: 10_000 }),
    );
  }

  /**
   * Arrasto curto e lento que NÃO troca: ~10% da largura em
   * passos de 100ms, com a soltura 100ms depois do último
   * movimento e na mesma posição — a velocidade final que o
   * componente mede é exatamente 0 e a distância fica abaixo
   * do limiar (#845).
   */
  async function slowDragAcross(target: Locator, box: DragBox, span: DragSpan) {
    await dispatchDrag(
      target,
      box,
      dragSteps(span, { moves: 5, stepMs: 100, baseMs: 20_000 }),
    );
  }

  /**
   * Flick: ~18% da largura em 32ms, com soltura aos 40ms. A
   * distância fica abaixo do limiar, mas a velocidade final
   * (o deslocamento inteiro sobre 40ms) passa com folga dos
   * 0,5 px/ms do componente em qualquer moldura real (#845).
   */
  async function flickAcross(target: Locator, box: DragBox, span: DragSpan) {
    await dispatchDrag(target, box, [
      { ratio: span.fromRatio, atMs: 30_000 },
      {
        ratio: span.fromRatio + (span.toRatio - span.fromRatio) / 2,
        atMs: 30_016,
      },
      { ratio: span.toRatio, atMs: 30_032 },
      { ratio: span.toRatio, atMs: 30_040 },
    ]);
  }

  function coverTarget(scope: Locator) {
    return scope.getByRole('button', { name: /abrir publicação/i });
  }

  async function coverBox(scope: Locator) {
    const box = await coverTarget(scope).boundingBox();
    if (!box) throw new Error('capa do post sem caixa para arrastar');
    return box;
  }

  test('arrasto de ~30% troca de foto; ~10% lento volta para a atual @smoke', async ({
    page,
  }) => {
    const { card, title } = await createGalleryPost(page, 'arrasto');
    await card.scrollIntoViewIfNeeded();
    await activeDot(card, 1);
    await expect(card.getByText('1/3')).toBeVisible();
    const target = coverTarget(card);
    const box = await coverBox(card);

    // ~30% da largura para a esquerda: passa para a foto 2, com o
    // selo acompanhando — sem abrir o post.
    await swipeAcross(target, box, { fromRatio: 0.85, toRatio: 0.55 });
    await activeDot(card, 2);
    await expect(card.getByText('2/3')).toBeVisible();
    await expect(page.getByRole('dialog', { name: /publicação/i })).toHaveCount(
      0,
    );

    // De volta à primeira foto pela bolinha.
    await card.getByRole('button', { name: /^foto 1$/i }).click();
    await activeDot(card, 1);

    // ~10% da largura, devagar (passos de 100ms e velocidade
    // final zero): abaixo do limiar e sem velocidade de flick —
    // a foto atual fica.
    await slowDragAcross(target, box, { fromRatio: 0.55, toRatio: 0.45 });
    await activeDot(card, 1);
    await expect(card.getByText('1/3')).toBeVisible();

    // No detalhe, o mesmo arrasto de ~30% também troca.
    await card.getByText(title).first().click();
    const detail = detailScope(page);
    await expect(detail).toBeVisible();
    await activeDot(detail, 1);
    // A foto do carrossel (não o avatar do autor): as URLs do stub
    // de imagens do stack E2E carregam o marcador e2e-images.
    const detailPhoto = detail.locator('img[src*="e2e-images"]').first();
    const detailBox = await detailPhoto.boundingBox();
    if (!detailBox) throw new Error('foto do detalhe sem caixa para arrastar');
    await swipeAcross(detailPhoto, detailBox, {
      fromRatio: 0.85,
      toRatio: 0.55,
    });
    await activeDot(detail, 2);
    await expect(detail.getByText('2/3')).toBeVisible();
  });

  test('flick rápido e curto também troca de foto', async ({ page }) => {
    const { card } = await createGalleryPost(page, 'flick');
    await card.scrollIntoViewIfNeeded();
    await activeDot(card, 1);
    const box = await coverBox(card);

    // ~18% da largura em 40ms: distância abaixo do limiar,
    // velocidade final alta — o flick troca.
    await flickAcross(coverTarget(card), box, {
      fromRatio: 0.62,
      toRatio: 0.44,
    });

    await activeDot(card, 2);
    await expect(card.getByText('2/3')).toBeVisible();
  });
});

test.describe('feed no celular: abas encostam na navbar (#1016)', () => {
  test('sem faixa do fundo entre a navbar e a barra de abas @smoke', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'mobile-chromium',
      'a faixa era do corte mobile do feed',
    );
    const user = await createConfirmedUser('feedtopo');
    await applySession(page, user);
    await page.goto('/feed');

    const navbar = page.getByRole('banner');
    const scope = page.getByRole('group', { name: 'Escopo do feed' });
    await expect(navbar).toBeVisible();
    await expect(scope).toBeVisible();

    const navbarBox = await navbar.boundingBox();
    const scopeBox = await scope.boundingBox();
    expect(navbarBox).not.toBeNull();
    expect(scopeBox).not.toBeNull();

    // Entre a base da navbar e o topo das abas só cabe a borda do
    // topo da coluna (0.1rem): antes da correção, o padding-top do
    // contêiner (fundo) e o da coluna (superfície) somavam 3.2rem
    // de faixa vazia (#1016).
    const gap = scopeBox!.y - (navbarBox!.y + navbarBox!.height);
    expect(gap).toBeGreaterThanOrEqual(-1);
    expect(gap).toBeLessThanOrEqual(3);
  });
});
