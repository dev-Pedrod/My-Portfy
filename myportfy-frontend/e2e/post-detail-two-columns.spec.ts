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
 * direita (só os comentários rolam). Post sem foto não abre no PC:
 * é lido e comentado no feed, e o link direto cai no feed na
 * posição dele. No celular, o post aberto é exatamente o de hoje
 * (top bar da #1037), com e sem foto.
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

async function openPost(page: Page, id: string) {
  await page.goto(`/post/${id}`);
  const dialog = page.getByRole('dialog', { name: /publicação/i });
  await expect(dialog).toBeVisible();
  return dialog;
}

/** A foto é a maior imagem do diálogo (o avatar é pequeno). */
async function largestImage(scope: Locator) {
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
    await addPhoto(author, tallId, 'alta.png', pngOfSize(400, 1200));
    const wideId = await createPostViaApi(author, {
      title: `Foto larga ${author.username}`,
      content: 'Post com foto larga (paisagem).',
    });
    await addPhoto(author, wideId, 'larga.png', pngOfSize(1600, 500));
    await applySession(page, author);

    const tallDialog = await openPost(page, tallId);
    const tallBox = await tallDialog.boundingBox();
    const tallPhoto = await (await largestImage(tallDialog)).boundingBox();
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
    const wideBox = await wideDialog.boundingBox();
    const widePhoto = await (await largestImage(wideDialog)).boundingBox();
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
    for (let i = 1; i <= 14; i++) {
      await addComment(author, postId, `Comentário número ${i} da jornada.`);
    }
    await applySession(page, author);

    const dialog = await openPost(page, postId);
    const composer = dialog.getByLabel('Novo comentário');
    await expect(composer).toBeVisible();
    const dialogBox = await dialog.boundingBox();
    const composerBox = await composer.boundingBox();
    const lastComment = dialog.getByText('Comentário número 14 da jornada.');
    // O último comentário começa fora da área visível da coluna.
    await expect(lastComment).toBeHidden();

    // Rola sobre a coluna de comentários: a lista anda, o resto não.
    await page.mouse.move(
      composerBox!.x + composerBox!.width / 2,
      dialogBox!.y + 200,
    );
    await page.mouse.wheel(0, 1200);
    await expect(lastComment).toBeVisible();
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

  test('post sem foto não abre no PC: nem pelo clique no feed, nem pelo link direto @smoke', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    const author = await createConfirmedUser('autor');
    const title = `Só texto no PC ${author.username}`;
    const postId = await createPostViaApi(author, {
      title,
      content: 'Post sem foto: no PC ele é lido no próprio feed.',
    });
    await applySession(page, author);

    // No feed, o título não é botão e clicar nele não abre nada.
    await page.goto('/feed');
    const titleText = page.getByText(title, { exact: true });
    await expect(titleText).toBeVisible();
    await expect(page.getByRole('button', { name: title })).toHaveCount(0);
    await titleText.click();
    await expect(page.getByRole('dialog', { name: /publicação/i })).toHaveCount(
      0,
    );
    await expect(page).toHaveURL(/\/feed/);

    // O link direto cai no feed, na posição do post, sem diálogo.
    await page.goto(`/post/${postId}`);
    await expect(page).toHaveURL(/\/feed/);
    await expect(page.getByRole('dialog', { name: /publicação/i })).toHaveCount(
      0,
    );
    await expect(page.getByText(title, { exact: true })).toBeInViewport();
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

    // Com foto: top bar da #1037 e diálogo de largura cheia.
    const photoDialog = await openPost(page, photoId);
    await expect(
      photoDialog.getByRole('button', { name: 'Voltar' }),
    ).toBeVisible();
    await expect(
      photoDialog.getByText('Publicação', { exact: true }),
    ).toBeVisible();
    const photoBox = await photoDialog.boundingBox();
    expect(Math.abs(photoBox!.width - MOBILE.width)).toBeLessThanOrEqual(1);
    await photoDialog.getByRole('button', { name: 'Voltar' }).click();
    await expect(photoDialog).toBeHidden();

    // Sem foto: no celular, abre normalmente (a regra é só do PC).
    const textDialog = await openPost(page, textId);
    await expect(
      textDialog.getByText(`Celular só texto ${author.username}`),
    ).toBeVisible();
    await expect(
      textDialog.getByRole('button', { name: 'Voltar' }),
    ).toBeVisible();
  });
});
