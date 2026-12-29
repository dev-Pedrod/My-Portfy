import { test, expect } from '@playwright/test';
import { PNG } from 'pngjs';

import { applySession, createConfirmedUser } from './helpers';

/**
 * Jornada do pacote do composer (#1042): post só com foto
 * publica e aparece no feed; publicar totalmente vazio mostra o
 * aviso amarelo e não envia; no celular o cabeçalho do composer
 * fica fixo enquanto o resto rola.
 */

function solidPng(red = 40, green = 120, blue = 220): Buffer {
  const png = new PNG({ width: 120, height: 90 });
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = red;
    png.data[i + 1] = green;
    png.data[i + 2] = blue;
    png.data[i + 3] = 255;
  }
  return PNG.sync.write(png);
}

async function openComposer(page: import('@playwright/test').Page) {
  await page.goto('/feed');
  await page
    .getByRole('button', { name: /criar publicação/i })
    .first()
    .click();
  const composer = page.getByRole('dialog', { name: /criar publicação/i });
  await expect(composer).toBeVisible();
  return composer;
}

test.describe('pacote do composer (#1042)', () => {
  test('post só com foto publica e aparece no feed @smoke', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const author = await createConfirmedUser('sofofo');
    await applySession(page, author);
    const composer = await openComposer(page);

    await composer.getByLabel(/adicionar imagem/i).setInputFiles({
      name: 'foto.png',
      mimeType: 'image/png',
      buffer: solidPng(),
    });
    const editor = page.getByRole('dialog', { name: 'Editar fotos' });
    await expect(editor).toBeVisible();
    await editor.getByRole('button', { name: 'Avançar' }).click();
    await expect(editor).toBeHidden();
    await expect(composer.getByText('1 foto')).toBeVisible();

    await composer.getByRole('button', { name: /^publicar$/i }).click();
    await expect(composer).toBeHidden({ timeout: 30_000 });

    const card = page
      .locator('article')
      .filter({ hasText: `@${author.username}` })
      .first();
    await expect(card).toBeVisible();
    await expect(card.locator('img').first()).toBeVisible();
  });

  test('publicar vazio mostra o aviso e não envia; título sozinho publica @smoke', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const author = await createConfirmedUser('vazio');
    await applySession(page, author);
    const composer = await openComposer(page);

    await composer.getByRole('button', { name: /^publicar$/i }).click();
    await expect(
      composer
        .getByRole('alert')
        .filter({ hasText: 'A publicação está vazia.' }),
    ).toBeVisible();
    await expect(composer).toBeVisible();

    const title = `Só título ${author.username}`;
    await composer.getByRole('textbox', { name: /^título$/i }).fill(title);
    await expect(composer.getByText('A publicação está vazia.')).toHaveCount(0);

    await composer.getByRole('button', { name: /^publicar$/i }).click();
    await expect(composer).toBeHidden({ timeout: 30_000 });
    const card = page.locator('article').filter({ hasText: title }).first();
    await expect(card).toBeVisible();
  });

  test('celular: cabeçalho fixo ao rolar o composer @smoke', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    const author = await createConfirmedUser('fixo');
    await applySession(page, author);
    const composer = await openComposer(page);

    const longText = Array.from(
      { length: 40 },
      (_, index) => `Linha ${index + 1} do texto longo da jornada.`,
    ).join('\n');
    await composer
      .getByRole('textbox', { name: /conteúdo da publicação/i })
      .fill(longText);

    const header = composer.locator('header');
    const scrolled = await composer.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
      return el.scrollTop;
    });
    expect(scrolled).toBeGreaterThan(0);

    const composerBox = await composer.boundingBox();
    const headerBox = await header.boundingBox();
    expect(composerBox).not.toBeNull();
    expect(headerBox).not.toBeNull();
    // Fixo: o topo do cabeçalho acompanha o topo do modal mesmo
    // depois da rolagem (sem sticky, ele sairia pela parte de cima).
    expect(Math.abs(headerBox!.y - composerBox!.y)).toBeLessThanOrEqual(2);
  });
});
