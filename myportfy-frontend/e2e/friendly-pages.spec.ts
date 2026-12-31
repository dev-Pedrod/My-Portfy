import { test, expect } from '@playwright/test';

import {
  applySession,
  createConfirmedUser,
  createPostViaApi,
  newUser,
} from './helpers';

// Páginas amigáveis (#1054): sucesso do cadastro com ilustração,
// sem abas (o seletor saiu do cadastro na #1166) e com o texto
// definido; erro de carregamento do feed
// com ilustração e "Tentar novamente" que refaz a busca.
test.describe('páginas amigáveis (#1054)', () => {
  test.describe('cadastro até a tela de sucesso', () => {
    // A jornada parte deslogada, sem o estado salvo.
    test.use({ storageState: { cookies: [], origins: [] } });

    test('sucesso sem abas, com o texto definido e o toast da confirmação @smoke', async ({
      page,
    }) => {
      const user = newUser('amigavel');
      await page.goto('/signup');
      // O seletor Entrar/Cadastrar saiu do cadastro (#1166): não
      // aparece em etapa nenhuma do formulário.
      await expect(
        page.getByRole('navigation', { name: /entrar ou cadastrar/i }),
      ).toHaveCount(0);
      await page.getByLabel(/nome completo/i).fill(user.fullName);
      await page.getByRole('button', { name: /^continuar$/i }).click();
      await page.getByRole('button', { name: /^pular$/i }).click();
      await page.getByLabel(/e-mail/i).fill(user.email);
      await page.getByLabel(/nome de usuário/i).fill(user.username);
      await page.getByRole('button', { name: /^continuar$/i }).click();
      await page.getByLabel(/^senha/i).fill(user.password);
      await page.getByLabel(/confirme a senha/i).fill(user.password);
      await page.getByRole('button', { name: /criar minha conta/i }).click();

      // Tela de sucesso: ilustração, texto final definido (primeiro
      // nome, sem marca) e NADA das abas Entrar/Cadastrar.
      await expect(page.getByText('Conta criada!')).toBeVisible({
        timeout: 20_000,
      });
      await expect(
        page.getByText(
          'Bem-vindo, Usuario. Sua conta já está pronta para usar.',
        ),
      ).toBeVisible();
      await expect(
        page.getByRole('navigation', { name: /entrar ou cadastrar/i }),
      ).toHaveCount(0);

      // O fluxo segue sozinho para o feed e o aviso do e-mail de
      // confirmação aparece (é o toast de 8s da #1054).
      await expect(page).toHaveURL(/\/feed/);
      await expect(
        page.getByText(/enviamos um e-mail de confirmação para você/i),
      ).toBeVisible();
    });
  });

  test('erro do feed mostra a ilustração e o botão tenta de novo de verdade @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('autor');
    const title = `Post da retomada ${author.username}`;
    await createPostViaApi(author, {
      title,
      content: 'Conteúdo que só aparece quando a busca é refeita.',
    });
    await applySession(page, author);

    // A lista do feed falha (500) até o teste liberar: a query
    // repete uma vez sozinha e para no estado de erro.
    let failing = true;
    await page.route(/\/api\/posts(\?|$)/, async (route) => {
      if (route.request().method() === 'GET' && failing) {
        return route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: '{"message":"erro forçado pelo teste"}',
        });
      }
      return route.continue();
    });

    await page.goto('/feed');
    await expect(
      page.getByText('Não foi possível carregar o feed.'),
    ).toBeVisible();
    await expect(page.locator('img[src*="server-down"]')).toBeVisible();
    await expect(page.getByText(title)).toHaveCount(0);

    // Com a API de volta, o botão refaz a busca e o feed carrega.
    failing = false;
    await page.getByRole('button', { name: /tentar novamente/i }).click();
    await expect(page.getByText(title)).toBeVisible({ timeout: 20_000 });
    await expect(
      page.getByText('Não foi possível carregar o feed.'),
    ).toHaveCount(0);
  });
});
