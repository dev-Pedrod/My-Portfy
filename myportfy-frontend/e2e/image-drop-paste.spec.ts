import { test, expect } from '@playwright/test';

import {
  addPhotoToPost,
  applySession,
  createConfirmedUser,
  createPostViaApi,
} from './helpers';

/**
 * Jornada da #638: colar (Ctrl+V) e soltar imagem anexam pelo mesmo
 * caminho do seletor de arquivos, no composer de publicação e no de
 * comentário. Os eventos são despachados com DataTransfer real no
 * contexto da página. A entrega do GIF pelo teclado do celular
 * (#968) chega ao campo de comentário como beforeinput com
 * DataTransfer — o campo é contenteditable justamente para o Chrome
 * do Android anunciar essa inserção ao teclado.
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
    // Colar abre o editor ao anexar (#1041): só o "Avançar"
    // joga a foto na galeria do composer.
    const editor = page.getByRole('dialog', { name: 'Editar fotos' });
    await expect(editor).toBeVisible({ timeout: 10_000 });
    await editor.getByRole('button', { name: 'Avançar' }).click();
    await expect(editor).toBeHidden();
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
    // Com foto para a página do post abrir também no PC (#1109:
    // post sem foto não abre no desktop e o composer de
    // comentário nem apareceria).
    await addPhotoToPost(author, postId);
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
    // Soltar abre o editor ao anexar (#1041): só o "Avançar"
    // confirma o anexo e mostra a prévia.
    const editor = page.getByRole('dialog', { name: 'Editar fotos' });
    await expect(editor).toBeVisible({ timeout: 10_000 });
    await editor.getByRole('button', { name: 'Avançar' }).click();
    await expect(editor).toBeHidden();
    await expect(page.getByAltText('Pré-visualização do anexo')).toBeVisible({
      timeout: 10_000,
    });
  });

  // Regressão da #968: num <textarea> o Gboard recusava o GIF na
  // origem ("Não é possível inserir este conteúdo aqui"); com o
  // campo contenteditable a entrega chega como beforeinput com o
  // arquivo e anexa pelo mesmo caminho do botão.
  test('GIF do teclado (beforeinput) no comentário mostra a prévia @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('teclado');
    const title = `Post do GIF de teclado ${author.username}`;
    const postId = await createPostViaApi(author, {
      title,
      content: 'Post para receber comentário com GIF do teclado.',
    });
    // Com foto, pelo mesmo motivo do teste do drop acima (#1109).
    await addPhotoToPost(author, postId);
    await applySession(page, author);
    await page.goto(`/post/${postId}`);
    const campo = page.getByLabel('Novo comentário');
    await expect(campo).toBeVisible({ timeout: 15_000 });
    await campo.click();
    await page.evaluate(() => {
      const file = new File(['GIF89a'], 'teclado.gif', {
        type: 'image/gif',
      });
      const transfer = new DataTransfer();
      transfer.items.add(file);
      document.querySelector('[aria-label="Novo comentário"]')?.dispatchEvent(
        new InputEvent('beforeinput', {
          bubbles: true,
          cancelable: true,
          inputType: 'insertFromPaste',
          dataTransfer: transfer,
        }),
      );
    });
    // O GIF também passa pelo editor ao anexar (#1041, sem
    // edição): só o "Avançar" confirma o anexo e mostra a prévia.
    const editor = page.getByRole('dialog', { name: 'Editar fotos' });
    await expect(editor).toBeVisible({ timeout: 10_000 });
    await editor.getByRole('button', { name: 'Avançar' }).click();
    await expect(editor).toBeHidden();
    await expect(page.getByAltText('Pré-visualização do anexo')).toBeVisible({
      timeout: 10_000,
    });
    // O arquivo anexou; nada dele virou texto no campo.
    await expect(campo).toHaveText('');
  });
});
