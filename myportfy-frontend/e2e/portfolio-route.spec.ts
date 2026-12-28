import { test, expect } from '@playwright/test';
import { applySession, createConfirmedUser } from './helpers';

// Rota do portfólio em /p/:username, redirect do link legado
// /:username e página 404 padrão do produto.
test.describe('rota do portfólio e 404 padrão', () => {
  test('link legado /:username redireciona para /p/:username @smoke', async ({
    page,
  }) => {
    const owner = await createConfirmedUser('rotalegado');
    await applySession(page, owner);

    await page.goto(`/${owner.username}`);

    await expect(page).toHaveURL(new RegExp(`/p/${owner.username}$`));
    // A página pública do dono mostra o atalho de edição.
    await expect(
      page.getByRole('link', { name: /editar portfólio/i }),
    ).toBeVisible();
  });

  test('/p/:username abre o portfólio direto, sem redirect', async ({
    page,
  }) => {
    const owner = await createConfirmedUser('rotanova');
    await applySession(page, owner);

    await page.goto(`/p/${owner.username}`);

    await expect(page).toHaveURL(new RegExp(`/p/${owner.username}$`));
    await expect(
      page.getByRole('link', { name: /editar portfólio/i }),
    ).toBeVisible();
  });

  test('endereço institucional sem página cai no 404 padrão @smoke', async ({
    page,
  }) => {
    await page.goto('/privacy');

    await expect(
      page.getByRole('heading', { name: 'Página não encontrada' }),
    ).toBeVisible();
    await expect(page.getByText('Portfólio não encontrado')).toHaveCount(0);
    await expect(page).toHaveURL(/\/privacy$/);
  });

  // #965: segmento fora do comprimento de username (3 a 16) nunca
  // foi portfólio de ninguém: 404 padrão, sem redirect para /p/.
  test('segmento fora do comprimento de username cai no 404 padrão @smoke', async ({
    page,
  }) => {
    await page.goto('/ab');

    await expect(
      page.getByRole('heading', { name: 'Página não encontrada' }),
    ).toBeVisible();
    await expect(page.getByText('Portfólio não encontrado')).toHaveCount(0);
    await expect(page).toHaveURL(/\/ab$/);

    await page.goto('/abcdefghijklmnopq');

    await expect(
      page.getByRole('heading', { name: 'Página não encontrada' }),
    ).toBeVisible();
    await expect(page.getByText('Portfólio não encontrado')).toHaveCount(0);
    await expect(page).toHaveURL(/\/abcdefghijklmnopq$/);
  });

  test('endereço de vários segmentos desconhecidos cai no 404 padrão', async ({
    page,
  }) => {
    await page.goto('/alguma/coisa');

    await expect(
      page.getByRole('heading', { name: 'Página não encontrada' }),
    ).toBeVisible();
  });

  test('/p/:username inexistente mantém o 404 específico do portfólio', async ({
    page,
  }) => {
    await page.goto('/p/usuario-que-nao-existe');

    await expect(
      page.getByRole('heading', { name: 'Portfólio não encontrado' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Página não encontrada' }),
    ).toHaveCount(0);
  });
});
