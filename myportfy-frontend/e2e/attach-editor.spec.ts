import { test, expect } from '@playwright/test';
import { PNG } from 'pngjs';

import {
  addPhotoToPost,
  applySession,
  createConfirmedUser,
  createPostViaApi,
} from './helpers';

/**
 * Jornada do editor ao anexar (#1041): anexar foto NÃO anexa
 * direto — abre o editor ("Editar fotos"); só o "Avançar" joga
 * a foto (queimada, se editada) no composer, e o "Cancelar"
 * descarta o anexo. Vale no post e no comentário.
 */

function solidPng(red = 220, green = 40, blue = 40): Buffer {
  const png = new PNG({ width: 120, height: 90 });
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = red;
    png.data[i + 1] = green;
    png.data[i + 2] = blue;
    png.data[i + 3] = 255;
  }
  return PNG.sync.write(png);
}

test.describe('editor ao anexar foto (#1041)', () => {
  test('post: editar com filtro e avançar publica a foto; o composer mostra a foto só depois do avanço @smoke', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const author = await createConfirmedUser('editor');
    await applySession(page, author);
    const title = `Post do editor ${author.username}`;
    await page.goto('/feed');
    await page
      .getByRole('button', { name: /criar publicação/i })
      .first()
      .click();
    const composer = page.getByRole('dialog', { name: /criar publicação/i });
    await composer.getByRole('textbox', { name: /^título$/i }).fill(title);
    await composer
      .getByRole('textbox', { name: /conteúdo da publicação/i })
      .fill('Publicação da jornada do editor ao anexar (#1041).');
    await composer.getByLabel(/adicionar imagem/i).setInputFiles({
      name: 'foto.png',
      mimeType: 'image/png',
      buffer: solidPng(),
    });

    const editor = page.getByRole('dialog', { name: 'Editar fotos' });
    await expect(editor).toBeVisible();
    // Antes do Avançar, a foto ainda não está no composer.
    await expect(composer.getByText('1 foto')).toHaveCount(0);

    await editor.getByRole('button', { name: 'Editar' }).click();
    await editor.getByRole('button', { name: 'Filtros' }).click();
    await editor.getByRole('button', { name: /P&B/i }).click();
    await editor.getByRole('button', { name: 'Concluído' }).click();
    await editor.getByRole('button', { name: 'Avançar' }).click();
    await expect(editor).toBeHidden();
    await expect(composer.getByText('1 foto')).toBeVisible();

    await composer.getByRole('button', { name: /^publicar$/i }).click();
    await expect(composer).toBeHidden({ timeout: 30_000 });
    const card = page.locator('article').filter({ hasText: title }).first();
    await expect(card).toBeVisible();
    await expect(card.locator('img').first()).toBeVisible();
  });

  test('post: cancelar no editor descarta o anexo @smoke', async ({ page }) => {
    test.setTimeout(120_000);
    const author = await createConfirmedUser('editorcancela');
    await applySession(page, author);
    await page.goto('/feed');
    await page
      .getByRole('button', { name: /criar publicação/i })
      .first()
      .click();
    const composer = page.getByRole('dialog', { name: /criar publicação/i });
    await composer.getByLabel(/adicionar imagem/i).setInputFiles({
      name: 'foto.png',
      mimeType: 'image/png',
      buffer: solidPng(40, 80, 220),
    });
    const editor = page.getByRole('dialog', { name: 'Editar fotos' });
    await expect(editor).toBeVisible();
    await editor.getByRole('button', { name: 'Cancelar' }).click();
    await expect(editor).toBeHidden();
    await expect(composer.getByText('1 foto')).toHaveCount(0);
    await expect(composer.locator('img[src^="data:image/png"]')).toHaveCount(0);
  });

  test('comentário: anexar abre o editor e o avanço mostra a prévia do anexo @smoke', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const author = await createConfirmedUser('editorcomentario');
    const postId = await createPostViaApi(author, {
      title: `Post para comentar ${author.username}`,
      content: 'Publicação da jornada do comentário com foto (#1041).',
    });
    // Com foto para a página do post abrir também no PC (#1109:
    // post sem foto não abre no desktop e o composer de
    // comentário nem apareceria).
    await addPhotoToPost(author, postId);
    await applySession(page, author);
    await page.goto(`/post/${postId}`);
    await page.getByLabel(/anexar imagem ou gif ao comentário/i).setInputFiles({
      name: 'comentario.png',
      mimeType: 'image/png',
      buffer: solidPng(40, 180, 80),
    });
    const editor = page.getByRole('dialog', { name: 'Editar fotos' });
    await expect(editor).toBeVisible();
    await editor.getByRole('button', { name: 'Avançar' }).click();
    await expect(editor).toBeHidden();
    await expect(page.getByAltText(/pré-visualização do anexo/i)).toBeVisible();
  });
});
