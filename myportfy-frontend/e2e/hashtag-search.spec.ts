import { test, expect } from '@playwright/test';
import {
  applySession,
  createConfirmedUser,
  createPostViaApi,
  getCategoryIdViaApi,
} from './helpers';

/**
 * Jornada da #1196: clicar na hashtag de um post abre a tela de
 * pesquisa com o filtro da categoria aplicado (chip removível e
 * postagens da categoria listadas, sem termo digitado). O feed
 * não filtra mais por hashtag: a URL antiga com ?category= abre
 * o feed comum, sem banner de filtro.
 *
 * Isolamento: os posts são do próprio teste, com títulos únicos
 * por usuário descartável; o post da hashtag nasce por último
 * para ser o mais recente da categoria na listagem da busca.
 */
test.describe('hashtag leva à pesquisa filtrada (#1196)', () => {
  test('clicar em #Tecnologia no feed abre a busca com a categoria aplicada @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('autor');

    // Os posts nascem COM a categoria, como os de verdade: quem
    // publica escolhendo a hashtag no composer anexa a categoria
    // ao post, e é dela que o clique na hashtag monta o filtro.
    // Hashtag solta no texto, sem categoria, abriria a busca pelo
    // termo, não a filtrada.
    const designId = await getCategoryIdViaApi(author, 'Design');
    const tecnologiaId = await getCategoryIdViaApi(author, 'Tecnologia');
    const otherTitle = `Post de design ${author.username}`;
    await createPostViaApi(author, {
      title: otherTitle,
      content: 'Conteúdo da outra categoria. #Design',
      categoriesId: [designId],
    });
    const title = `Post da hashtag ${author.username}`;
    await createPostViaApi(author, {
      title,
      content: 'Conteúdo com a hashtag da jornada. #Tecnologia',
      categoriesId: [tecnologiaId],
    });

    await applySession(page, author);
    await page.goto('/feed');
    const card = page.locator('article', { hasText: title });
    await expect(card.getByText(title)).toBeVisible();
    await card.getByRole('link', { name: '#Tecnologia' }).click();

    await expect(page).toHaveURL(/\/busca\?type=posts&categoryId=\d+/);
    // O chip da categoria chega aplicado e removível, no padrão
    // dos filtros da busca (#1144).
    await expect(
      page.getByRole('button', { name: 'Remover filtro Tecnologia' }),
    ).toBeVisible();
    // Sem termo digitado, as postagens da categoria aparecem; a
    // de outra categoria, não.
    await expect(page.getByText(title)).toBeVisible();
    await expect(page.getByText(otherTitle)).toHaveCount(0);
  });

  test('feed com ?category= não filtra mais nem mostra o banner @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('autor');
    const title = `Post sem filtro ${author.username}`;
    await createPostViaApi(author, {
      title,
      content: 'Conteúdo comum da jornada, sem hashtag nenhuma.',
    });

    await applySession(page, author);
    await page.goto('/feed?category=Tecnologia');
    // O post sem a categoria aparece: o parâmetro não filtra
    // mais, e o banner "Filtrando por" não existe.
    await expect(page.getByText(title)).toBeVisible();
    await expect(page.getByText(/Filtrando por/)).toHaveCount(0);
  });
});
