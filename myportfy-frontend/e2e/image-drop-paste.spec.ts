import { test, expect } from '@playwright/test';

import { applySession, createConfirmedUser, createPostViaApi } from './helpers';

/**
 * Jornada da #638: colar (Ctrl+V) e soltar imagem anexam pelo mesmo
 * caminho do seletor de arquivos, no composer de publicação e no de
 * comentário. Os eventos são despachados com DataTransfer real no
 * contexto da página.
 */
test.describe('arrastar e colar imagem (#638)', () => {
  test('colar foto no composer de publicação anexa a foto @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('colar');
    await applySession(page, author);
    await page.goto('/feed');
    await page
      .getByRole('button', { name: /criar publicação/i })
      .first()
      .click();
    const dialog = page.getByRole('dialog');
    await dialog
      .getByRole('textbox', { name: /conteúdo da publicação/i })
      .click();
    await page.evaluate(() => {
      const file = new File(['img'], 'colada.png', { type: 'image/png' });
      const transfer = new DataTransfer();
      transfer.items.add(file);
      document.querySelector('[role="dialog"]')?.dispatchEvent(
        new ClipboardEvent('paste', {
          clipboardData: transfer,
          bubbles: true,
        }),
      );
    });
    await expect(dialog.getByText('1 foto')).toBeVisible({
      timeout: 10_000,
    });
  });

  test('soltar foto no composer de comentário mostra a prévia @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('soltar');
    const title = `Post do drop ${author.username}`;
    const postId = await createPostViaApi(author, {
      title,
      content: 'Post para receber comentário com foto solta.',
    });
    await applySession(page, author);
    await page.goto(`/post/${postId}`);
    const campo = page.getByLabel('Novo comentário');
    await expect(campo).toBeVisible({ timeout: 15_000 });
    await page.evaluate(() => {
      const file = new File(['img'], 'solta.png', { type: 'image/png' });
      const transfer = new DataTransfer();
      transfer.items.add(file);
      const form = document
        .querySelector('[aria-label="Novo comentário"]')
        ?.closest('form');
      form?.dispatchEvent(
        new DragEvent('drop', { dataTransfer: transfer, bubbles: true }),
      );
    });
    await expect(page.getByAltText('Pré-visualização do anexo')).toBeVisible({
      timeout: 10_000,
    });
  });
});
