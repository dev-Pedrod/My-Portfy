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
 * Jornada da #1109: no PC (≥821px) o post aberto com foto vira um
 * modal de tamanho fixo em duas colunas — palco da foto à esquerda
 * (foto inteira, controles sobre a imagem) e coluna de conversa à
 * direita (só os comentários rolam). Post sem foto abre no PC na
 * coluna única de sempre, texto em cima e comentários embaixo
 * (#1216, que substitui a regra da #1109 de não abrir). No
 * celular, o post aberto é exatamente o de hoje (top bar da
 * #1037), com e sem foto.
 */

const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };

/** PNG sólido de tamanho qualquer (o solidPng dos helpers é 64x64). */
function pngOfSize(width: number, height: number): Buffer {
  const png = new PNG({ width, height });
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = 92;
    png.data[i + 1] = 235;
    png.data[i + 2] = 174;
    png.data[i + 3] = 255;
  }
  return PNG.sync.write(png);
}

async function addPhoto(
  user: E2eUser,
  postId: string,
  name: string,
  png: Buffer,
) {
  const form = new FormData();
  form.append(
    'file',
    new Blob([new Uint8Array(png)], { type: 'image/png' }),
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

/** URL pública da foto do post, como a API devolve no detalhe. */
async function imageUrlOf(user: E2eUser, postId: string): Promise<string> {
  const response = await fetch(`${API_URL}/posts/${postId}`, {
    headers: { Cookie: user.cookieHeader },
  });
  if (!response.ok) {
    throw new Error(`detalhe do post falhou: ${response.status}`);
  }
  const detail = (await response.json()) as { imageURL?: string };
  if (!detail.imageURL) throw new Error('post sem imageURL no detalhe');
  return detail.imageURL;
}

async function addComment(user: E2eUser, postId: string, content: string) {
  const response = await fetch(`${API_URL}/posts/${postId}/comments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: user.cookieHeader,
    },
    body: JSON.stringify({ content }),
  });
  if (!response.ok) {
    throw new Error(
      `comentário falhou: ${response.status} ${await response.text()}`,
    );
  }
}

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
  await expect(dialog).toBeVisible();
  return dialog;
}

/** A foto é a maior imagem do diálogo (o avatar é pequeno). */
async function largestImage(scope: Locator) {
  const scan = async (): Promise<{
    best: Locator | null;
    bestArea: number;
  }> => {
    const images = scope.locator('img');
    const count = await images.count();
    let best: Locator | null = null;
    let bestArea = 0;
    for (let i = 0; i < count; i++) {
      const box = await images.nth(i).boundingBox();
      if (box && box.width * box.height > bestArea) {
        bestArea = box.width * box.height;
        best = images.nth(i);
      }
    }
    return { best, bestArea };
  };
  // O diálogo de link direto abre com o esqueleto (sem o post
  // pronto): a foto só entra no DOM quando a busca do detalhe
  // resolve. A varredura sem espera não achava imagem nenhuma
  // nesse intervalo — no desktop era corrida (passava no retry),
  // no projeto mobile era falha certa. Espera a maior imagem
  // passar de um avatar (42x42) antes de medir: quem entra é a
  // foto, já montada no palco/moldura.
  await expect
    .poll(async () => (await scan()).bestArea, { timeout: 20_000 })
    .toBeGreaterThan(10_000);
  const { best } = await scan();
  if (!best) throw new Error('nenhuma imagem no diálogo');
  return best;
}

test.describe('post aberto em duas colunas no PC (#1109)', () => {
  test('o modal tem o mesmo tamanho para foto alta e foto larga, e a foto entra inteira @smoke', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    const author = await createConfirmedUser('autor');
    const tallId = await createPostViaApi(author, {
      title: `Foto alta ${author.username}`,
      content: 'Post com foto alta (retrato).',
    });
    const tallPng = pngOfSize(400, 1200);
    await addPhoto(author, tallId, 'alta.png', tallPng);
    const wideId = await createPostViaApi(author, {
      title: `Foto larga ${author.username}`,
      content: 'Post com foto larga (paisagem).',
    });
    const widePng = pngOfSize(1600, 500);
    await addPhoto(author, wideId, 'larga.png', widePng);
    // A stack não serve os bytes das imagens (o stub devolve a
    // URL sem conteúdo): sem interceptar, a foto nunca carrega, a
    // medida natural não existe e o palco fica na proporção
    // padrão (4/3). Como na jornada da #1014, o pedido de cada
    // foto publicada recebe o PNG de verdade, nas dimensões que
    // a jornada criou — é a medida natural que dimensiona a
    // moldura do palco.
    const tallUrl = await imageUrlOf(author, tallId);
    const wideUrl = await imageUrlOf(author, wideId);
    // O casamento é pelo CAMINHO da foto (o identificador dela
    // no armazenamento), não pela URL inteira: a exibição pede a
    // foto por variantes derivadas da mesma base (larguras do
    // srcSet, parâmetros de entrega), e quem identifica a foto é
    // o caminho — é ele que tem que receber os bytes certos,
    // qualquer que seja a variante pedida.
    const tallPath = new URL(tallUrl).pathname;
    const widePath = new URL(wideUrl).pathname;
    await page.route(
      (url) => url.pathname === tallPath,
      (route) => route.fulfill({ contentType: 'image/png', body: tallPng }),
    );
    await page.route(
      (url) => url.pathname === widePath,
      (route) => route.fulfill({ contentType: 'image/png', body: widePng }),
    );
    await applySession(page, author);

    const tallDialog = await openPost(page, tallId);
    const tallImg = await largestImage(tallDialog);
    // Espera a foto carregar e a moldura assumir a proporção
    // medida dela (1:3) antes de conferir a geometria.
    await expect
      .poll(async () => {
        const box = await tallImg.boundingBox();
        return box && box.width > 0 ? box.height / box.width : 0;
      })
      .toBeGreaterThan(2.5);
    const tallBox = await tallDialog.boundingBox();
    const tallPhoto = await tallImg.boundingBox();
    expect(tallBox).not.toBeNull();
    expect(tallPhoto).not.toBeNull();
    // Foto alta: entra inteira, com a proporção dela (1:3), sem corte.
    expect(tallPhoto!.height / tallPhoto!.width).toBeGreaterThan(2.5);
    // A foto mora no palco, à esquerda da coluna: termina antes
    // dos últimos ~400px do modal.
    expect(tallPhoto!.x + tallPhoto!.width).toBeLessThan(
      tallBox!.x + tallBox!.width - 300,
    );
    await tallDialog.getByRole('button', { name: 'Fechar publicação' }).click();
    await expect(tallDialog).toBeHidden();

    const wideDialog = await openPost(page, wideId);
    const wideImg = await largestImage(wideDialog);
    await expect
      .poll(async () => {
        const box = await wideImg.boundingBox();
        return box && box.height > 0 ? box.width / box.height : 0;
      })
      .toBeGreaterThan(2.7);
    const wideBox = await wideDialog.boundingBox();
    const widePhoto = await wideImg.boundingBox();
    expect(wideBox).not.toBeNull();
    expect(widePhoto).not.toBeNull();
    // Foto larga: proporção dela (3.2:1), inteira.
    expect(widePhoto!.width / widePhoto!.height).toBeGreaterThan(2.7);
    // O modal NÃO muda de tamanho entre os dois formatos.
    expect(Math.abs(wideBox!.width - tallBox!.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(wideBox!.height - tallBox!.height)).toBeLessThanOrEqual(1);
  });

  test('autor vê olho, lápis e lixeira (e o selo sobre a foto); visitante vê a bandeira @smoke', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    const author = await createConfirmedUser('autor');
    const visitor = await createConfirmedUser('visita');
    const postId = await createPostViaApi(author, {
      title: `Ações do post ${author.username}`,
      content: 'Post para as ações de autor e visitante.',
    });
    await addPhoto(author, postId, 'foto.png', pngOfSize(900, 900));

    await applySession(page, author);
    const ownDialog = await openPost(page, postId);
    await expect(
      ownDialog.getByRole('button', {
        name: 'Visibilidade do contador de visualizações',
      }),
    ).toBeVisible();
    await expect(
      ownDialog.getByRole('button', { name: 'Editar publicação' }),
    ).toBeVisible();
    await expect(
      ownDialog.getByRole('button', { name: 'Excluir publicação' }),
    ).toBeVisible();
    // Autor nunca denuncia o próprio post.
    await expect(
      ownDialog.getByRole('button', { name: 'Denunciar publicação' }),
    ).toHaveCount(0);
    // O selo de visualizações fica sobre a foto, no canto dela.
    const badge = ownDialog.getByLabel(/Visualizações:/);
    await expect(badge).toBeVisible();
    const badgeBox = await badge.boundingBox();
    const photoBox = await (await largestImage(ownDialog)).boundingBox();
    expect(badgeBox).not.toBeNull();
    expect(photoBox).not.toBeNull();
    expect(badgeBox!.x).toBeGreaterThanOrEqual(photoBox!.x);
    expect(badgeBox!.x + badgeBox!.width).toBeLessThanOrEqual(
      photoBox!.x + photoBox!.width + 1,
    );
    expect(badgeBox!.y + badgeBox!.height).toBeLessThanOrEqual(
      photoBox!.y + photoBox!.height + 1,
    );
    await ownDialog.getByRole('button', { name: 'Fechar publicação' }).click();
    await expect(ownDialog).toBeHidden();

    await applySession(page, visitor);
    const visitorDialog = await openPost(page, postId);
    await expect(
      visitorDialog.getByRole('button', { name: 'Denunciar publicação' }),
    ).toBeVisible();
    await expect(
      visitorDialog.getByRole('button', { name: 'Editar publicação' }),
    ).toHaveCount(0);
    await expect(
      visitorDialog.getByRole('button', { name: 'Excluir publicação' }),
    ).toHaveCount(0);
  });

  test('carrossel no palco: bolinhas, contador e setas sobre a foto @smoke', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    const author = await createConfirmedUser('autor');
    const postId = await createPostViaApi(author, {
      title: `Galeria no palco ${author.username}`,
      content: 'Duas fotos para os controles do palco.',
    });
    await addPhoto(author, postId, 'um.png', pngOfSize(1000, 800));
    await addPhoto(author, postId, 'dois.png', pngOfSize(1000, 800));
    await applySession(page, author);

    const dialog = await openPost(page, postId);
    const photoBox = await (await largestImage(dialog)).boundingBox();
    expect(photoBox).not.toBeNull();

    // Contador de posição dentro da foto, no canto superior.
    const counter = dialog.getByText('1/2', { exact: true });
    await expect(counter).toBeVisible();
    const counterBox = await counter.boundingBox();
    expect(counterBox!.x).toBeGreaterThanOrEqual(photoBox!.x);
    expect(counterBox!.x + counterBox!.width).toBeLessThanOrEqual(
      photoBox!.x + photoBox!.width + 1,
    );
    expect(counterBox!.y).toBeGreaterThanOrEqual(photoBox!.y);
    expect(counterBox!.y).toBeLessThan(photoBox!.y + photoBox!.height / 2);

    // Bolinhas dentro da foto (estilo do feed), não abaixo dela.
    const dot = dialog.getByRole('button', { name: 'Foto 2' });
    await expect(dot).toBeVisible();
    const dotBox = await dot.boundingBox();
    expect(dotBox!.y + dotBox!.height).toBeLessThanOrEqual(
      photoBox!.y + photoBox!.height + 1,
    );
    expect(dotBox!.y).toBeGreaterThan(photoBox!.y);

    // Seta de contorno na borda da foto troca a foto.
    await dialog.getByRole('button', { name: 'Próxima foto' }).click();
    await expect(dialog.getByText('2/2', { exact: true })).toBeVisible();
    await expect(
      dialog.getByRole('button', { name: 'Foto anterior' }),
    ).toBeVisible();
  });

  test('só os comentários rolam: o campo de comentar fica ancorado e o modal não mexe @smoke', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    const author = await createConfirmedUser('autor');
    const postId = await createPostViaApi(author, {
      title: `Rolagem da coluna ${author.username}`,
      content: 'Post com muitos comentários.',
    });
    await addPhoto(author, postId, 'foto.png', pngOfSize(900, 900));
    // Uma página cheia (20): a lista transborda a área da coluna
    // com folga em qualquer altura de modal.
    for (let i = 1; i <= 20; i++) {
      await addComment(author, postId, `Comentário número ${i} da jornada.`);
    }
    await applySession(page, author);

    const dialog = await openPost(page, postId);
    const composer = dialog.getByLabel('Novo comentário');
    await expect(composer).toBeVisible();
    const dialogBox = await dialog.boundingBox();
    const composerBox = await composer.boundingBox();

    // A rolagem se confere pela geometria da área rolável, não
    // por "visível/oculto": para o Playwright, comentário fora
    // da área continua "visível" (ele tem caixa; o recorte do
    // overflow não entra na conta do toBeVisible). A sonda sobe
    // do último comentário até o ancestral rolável dele e lê a
    // área, o quanto ela transborda e se o último comentário
    // cruza a janela da área.
    type ScrollProbe = {
      area: { x: number; y: number; width: number; height: number };
      scrollHeight: number;
      clientHeight: number;
      scrollTop: number;
      lastInside: boolean;
    };
    const probeScroll = () =>
      dialog.evaluate((root): ScrollProbe | null => {
        const comments = root.querySelectorAll('[data-comment-id]');
        const last = comments[comments.length - 1];
        if (!last) return null;
        let node: HTMLElement | null = last.parentElement;
        while (node && node !== root) {
          const style = getComputedStyle(node);
          if (
            (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
            node.scrollHeight > node.clientHeight
          ) {
            break;
          }
          node = node.parentElement;
        }
        if (!node || node === root) return null;
        const area = node.getBoundingClientRect();
        const box = last.getBoundingClientRect();
        return {
          area: {
            x: area.x,
            y: area.y,
            width: area.width,
            height: area.height,
          },
          scrollHeight: node.scrollHeight,
          clientHeight: node.clientHeight,
          scrollTop: node.scrollTop,
          lastInside: box.bottom > area.top && box.top < area.bottom,
        };
      });

    const before = await probeScroll();
    if (!before) {
      throw new Error('lista de comentários sem área rolável própria');
    }
    // A lista transborda a área: é ela, e só ela, que rola.
    expect(before.scrollHeight).toBeGreaterThan(before.clientHeight);
    // O último comentário começa fora da janela da área.
    expect(before.lastInside).toBe(false);

    // Rola sobre a lista: ela anda, o resto não.
    await page.mouse.move(
      before.area.x + before.area.width / 2,
      before.area.y + before.area.height / 2,
    );
    await page.mouse.wheel(0, 1500);
    await expect
      .poll(async () => (await probeScroll())?.scrollTop ?? 0)
      .toBeGreaterThan(0);
    // Uma volta de roda só não cobre a lista: os 20 comentários
    // somam bem mais que o dobro da altura da área, e o último
    // só entra na janela perto do fim da rolagem (com 1500px
    // ele ficava ~800px abaixo da janela e o poll estourava).
    // A roda repete dentro do poll, como o usuário faria,
    // até o último comentário aparecer na área.
    await expect
      .poll(async () => {
        await page.mouse.wheel(0, 1500);
        return (await probeScroll())?.lastInside ?? false;
      })
      .toBe(true);
    await expect(composer).toBeVisible();
    const dialogBoxAfter = await dialog.boundingBox();
    expect(Math.abs(dialogBoxAfter!.y - dialogBox!.y)).toBeLessThanOrEqual(1);
    expect(
      Math.abs(dialogBoxAfter!.height - dialogBox!.height),
    ).toBeLessThanOrEqual(1);
    const composerBoxAfter = await composer.boundingBox();
    expect(Math.abs(composerBoxAfter!.y - composerBox!.y)).toBeLessThanOrEqual(
      1,
    );
  });

  test('post sem foto abre no PC em coluna única: pelo clique no feed e pelo link direto (#1216) @smoke', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    const author = await createConfirmedUser('autor');
    const title = `Só texto no PC ${author.username}`;
    const postId = await createPostViaApi(author, {
      title,
      content: 'Post sem foto: no PC ele abre em coluna única.',
    });
    await applySession(page, author);

    // No feed, o título é botão e clicar nele abre o diálogo.
    await page.goto('/feed');
    const titleButton = page.getByRole('button', { name: title });
    await expect(titleButton).toBeVisible();
    await titleButton.click();
    const dialog = page.getByRole('dialog', { name: /publicação/i });
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/post/${postId}`));
    // Coluna única: o diálogo é o estreito (até 72rem), não o
    // palco largo de duas colunas (118rem) do post com foto.
    const box = await dialog.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeLessThan(900);
    // Texto em cima e o campo de comentário no mesmo diálogo.
    await expect(dialog.getByText(title, { exact: true })).toBeVisible();
    await expect(
      dialog.getByRole('textbox', { name: 'Novo comentário' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Fechar publicação' }).click();
    await expect(dialog).toHaveCount(0);

    // O link direto abre o mesmo diálogo, sem cair no feed.
    await page.goto(`/post/${postId}`);
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/post/${postId}`));
    await expect(dialog.getByText(title, { exact: true })).toBeVisible();
  });

  test('link direto de post sem foto no PC não mostra o diálogo em carregamento e abre resolvido (#1183/#1216) @smoke', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    const author = await createConfirmedUser('autor');
    const title = `Link direto sem carregamento falso ${author.username}`;
    const postId = await createPostViaApi(author, {
      title,
      content: 'Post sem foto: o link direto abre sem a tela falsa.',
    });

    // Comporta do detalhe (padrão da #858): segura a resposta do
    // GET para provar o que a tela mostra ENQUANTO ela não volta.
    // Antes da #1183, o diálogo "Publicação" abria em
    // "Carregando…" por toda a busca e só então caía no feed.
    let releaseDetail!: () => void;
    const detailGate = new Promise<void>((resolve) => {
      releaseDetail = resolve;
    });
    let markDetailInFlight!: () => void;
    const detailInFlight = new Promise<void>((resolve) => {
      markDetailInFlight = resolve;
    });
    await page.route(`**/posts/${postId}`, async (route) => {
      markDetailInFlight();
      await detailGate;
      await route.continue();
    });

    await applySession(page, author);
    await page.goto(`/post/${postId}`);
    await detailInFlight;

    // Detalhe em voo e nenhum diálogo na tela: o fundo (feed)
    // fica como está.
    const dialog = page.getByRole('dialog', { name: /publicação/i });
    await expect(dialog).toHaveCount(0);

    releaseDetail();
    // Resolvido sem foto: o diálogo abre já com o post, na rota
    // do post (#1216), sem ter passado por tela de carregamento.
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/post/${postId}`));
    await expect(dialog.getByText(title, { exact: true })).toBeVisible();
  });

  test('celular: o post aberto é o de hoje, com e sem foto (#1109 não toca) @smoke', async ({
    page,
  }) => {
    await page.setViewportSize(MOBILE);
    const author = await createConfirmedUser('autor');
    const photoId = await createPostViaApi(author, {
      title: `Celular com foto ${author.username}`,
      content: 'Post com foto no celular.',
    });
    await addPhoto(author, photoId, 'foto.png', pngOfSize(900, 900));
    const textId = await createPostViaApi(author, {
      title: `Celular só texto ${author.username}`,
      content: 'Post sem foto no celular: abre como sempre.',
    });
    await applySession(page, author);

    // Com foto: top bar da #1037 e o detalhe em largura cheia —
    // desde a #1156, a página do post (a casca) no lugar do
    // diálogo de largura cheia.
    const photoScope = await openPost(page, photoId);
    await expect(
      photoScope.getByRole('button', { name: 'Voltar' }),
    ).toBeVisible();
    await expect(
      photoScope.getByText('Publicação', { exact: true }),
    ).toBeVisible();
    const photoBox = await photoScope.boundingBox();
    expect(Math.abs(photoBox!.width - MOBILE.width)).toBeLessThanOrEqual(1);
    await photoScope.getByRole('button', { name: 'Voltar' }).click();
    await expect(photoScope).toBeHidden();

    // Sem foto: no celular, abre normalmente (a regra é só do PC).
    const textScope = await openPost(page, textId);
    await expect(
      textScope.getByText(`Celular só texto ${author.username}`),
    ).toBeVisible();
    await expect(
      textScope.getByRole('button', { name: 'Voltar' }),
    ).toBeVisible();
  });
});
