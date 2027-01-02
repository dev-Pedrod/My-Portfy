import { test, expect } from '@playwright/test';
import {
  addPhotoToPost,
  applySession,
  createConfirmedUser,
  createPostViaApi,
} from './helpers';

/**
 * Jornada da #1229: o botão Filtros é fixo na tela de pesquisa,
 * inclusive antes de digitar, e a pesquisa funciona só com filtro,
 * sem termo. O relato: a pesquisa abria sem o botão, e sem 3
 * letras não havia como filtrar nada.
 */
test.describe('pesquisa só com filtro (#1229)', () => {
  test('abrir Filtros sem digitar e filtrar por foto lista só os posts com foto @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('autor');
    const withPhotoTitle = `Post com foto ${author.username}`;
    const noPhotoTitle = `Post sem foto ${author.username}`;
    const withPhoto = await createPostViaApi(author, {
      title: withPhotoTitle,
      content: 'Conteúdo do post com foto.',
    });
    await addPhotoToPost(author, withPhoto);
    await createPostViaApi(author, {
      title: noPhotoTitle,
      content: 'Conteúdo do post sem foto.',
    });

    await applySession(page, author);
    await page.goto('/busca');

    // Sem termo nenhum, o botão Filtros está na tela e o aviso das
    // 3 letras aparece ao lado dele, não no lugar dele.
    await expect(page.getByRole('button', { name: 'Filtros' })).toBeVisible();
    await expect(
      page.getByText('Digite pelo menos 3 letras para buscar.'),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Filtros' }).click();
    const sheet = page.getByRole('dialog', { name: 'Filtros da busca' });
    await sheet.getByRole('switch', { name: 'Somente com foto' }).click();
    await sheet.getByRole('button', { name: 'Aplicar' }).click();

    await expect(page).toHaveURL(/hasPhoto=true/);
    // Sem termo, a listagem é a dos posts com foto; o aviso some.
    await expect(page.getByText(withPhotoTitle)).toBeVisible();
    await expect(page.getByText(noPhotoTitle)).toHaveCount(0);
    await expect(
      page.getByText('Digite pelo menos 3 letras para buscar.'),
    ).toHaveCount(0);
  });
});
