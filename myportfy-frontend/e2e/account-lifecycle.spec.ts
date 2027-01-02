import { test, expect, type Page } from '@playwright/test';

import {
  API_URL,
  applySession,
  createConfirmedUser,
  createPostViaApi,
  deleteAccountViaApi,
  loginViaUi,
  reactivationLinkFromMailpit,
} from './helpers';

/**
 * Jornadas do ciclo de vida da conta que as entregas #754, #757 e
 * #763 trouxeram sem a jornada E2E do mesmo PR (lacuna apontada
 * pela revisão regressiva da rodada 2, issue #773): excluir a
 * conta pelas Configurações, retirar a própria denúncia em
 * "Minhas denúncias" e voltar pela reativação por e-mail.
 */

/**
 * Abre o login como visitante. Os projetos rodam com a sessão
 * salva do setup; com sessão válida o app redireciona /signin
 * para o feed e os links da tela nunca aparecem (a corrida
 * derrubou o smoke do PR #778 nas duas tentativas do mobile).
 */
async function gotoSigninAsVisitor(page: Page): Promise<void> {
  await page.context().clearCookies();
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/signin');
}
test.describe('ciclo de vida da conta', () => {
  test('excluir a conta pelas configurações encerra a sessão e o acesso @smoke', async ({
    page,
  }) => {
    const user = await createConfirmedUser('exclui');
    await applySession(page, user);

    await page.goto('/settings');
    await expect(
      page.getByRole('heading', { name: 'Excluir conta' }),
    ).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: 'Excluir minha conta' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toBeVisible({ timeout: 20_000 });
    await expect(dialog.getByText(/30 dias para voltar/i)).toBeVisible();
    await dialog.getByRole('button', { name: 'Confirmar' }).click();

    // Sucesso chama o logout: a jornada termina na tela de login.
    await expect(page).toHaveURL(/\/signin/, { timeout: 20_000 });

    // E a conta excluída não entra mais (fato de servidor pela API).
    const login = await fetch(`${API_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: user.username,
        password: user.password,
      }),
    });
    expect(login.status).toBe(401);
  });

  test('minhas denúncias: denunciar, ver na seção e retirar @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('autor');
    const reporter = await createConfirmedUser('denunciante');
    const title = `Post denunciado pelo dono da denúncia ${author.username}`;
    await createPostViaApi(author, {
      title,
      content: 'Conteúdo que será denunciado pelo visitante.',
    });

    await applySession(page, reporter);
    await page.goto('/feed?scope=general');
    const postCard = page.locator('article').filter({ hasText: title }).first();
    await expect(postCard).toBeVisible({ timeout: 20_000 });
    await postCard
      .getByRole('button', { name: 'Denunciar publicação' })
      .click();
    const reportDialog = page.getByRole('dialog', {
      name: 'Denunciar publicação',
    });
    await expect(reportDialog).toBeVisible({ timeout: 20_000 });
    await reportDialog.getByLabel('Spam').check();
    await reportDialog.getByRole('button', { name: 'Enviar denúncia' }).click();
    await expect(page.getByText(/denúncia enviada/i).last()).toBeVisible({
      timeout: 20_000,
    });

    await page.goto('/settings');
    await expect(
      page.getByRole('heading', { name: 'Minhas denúncias' }),
    ).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(/Em análise/).first()).toBeVisible({
      timeout: 20_000,
    });
    await page.getByRole('button', { name: 'Retirar denúncia' }).click();
    const confirmDialog = page.getByRole('alertdialog');
    await expect(confirmDialog).toBeVisible({ timeout: 20_000 });
    await confirmDialog.getByRole('button', { name: 'Confirmar' }).click();
    await expect(page.getByText('Denúncia retirada.')).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText(/Retirada/).first()).toBeVisible({
      timeout: 20_000,
    });
    await expect(
      page.getByRole('button', { name: 'Retirar denúncia' }),
    ).toHaveCount(0);
  });

  test('reativar conta: link no login, pedido genérico e erro de token @smoke', async ({
    page,
  }) => {
    await gotoSigninAsVisitor(page);
    await page.getByRole('link', { name: 'Reativar conta' }).click();
    await expect(page).toHaveURL(/\/reativar-conta/);
    await expect(
      page.getByRole('heading', {
        name: 'Digite o e-mail da conta excluída',
      }),
    ).toBeVisible({ timeout: 20_000 });

    // A resposta é genérica mesmo sem conta excluída naquele e-mail.
    await page.getByLabel('E-mail').fill('ninguem@e2e.local');
    await page
      .getByRole('button', { name: 'Enviar link de reativação' })
      .click();
    await expect(
      page.getByRole('heading', { name: 'Verifique seu email' }),
    ).toBeVisible({ timeout: 20_000 });

    // Token inválido: a página pede a confirmação e o erro só
    // aparece depois do clique (#1225), com caminho para outro link.
    await page.goto('/reativar-conta/confirmar?token=token-invalido');
    await page.getByRole('button', { name: 'Reativar minha conta' }).click();
    await expect(
      page.getByRole('heading', { name: 'Este link não vale mais' }),
    ).toBeVisible({ timeout: 20_000 });
    await expect(
      page.getByRole('link', { name: 'Pedir um link novo' }),
    ).toBeVisible();
  });

  test('reativar conta pelo link do e-mail devolve o acesso @smoke', async ({
    page,
  }) => {
    const user = await createConfirmedUser('retorno');
    await deleteAccountViaApi(user);

    await gotoSigninAsVisitor(page);
    await page.getByRole('link', { name: 'Reativar conta' }).click();
    await page.getByLabel('E-mail').fill(user.email);
    await page
      .getByRole('button', { name: 'Enviar link de reativação' })
      .click();
    await expect(
      page.getByRole('heading', { name: 'Verifique seu email' }),
    ).toBeVisible({ timeout: 20_000 });

    const link = await reactivationLinkFromMailpit(user.email);
    await page.goto(link);
    // #1225: abrir não consome; o clique no botão reativa.
    await page.getByRole('button', { name: 'Reativar minha conta' }).click();
    await expect(
      page.getByRole('heading', { name: 'Sua conta foi reativada!' }),
    ).toBeVisible({ timeout: 20_000 });
    await page.getByRole('link', { name: 'Entrar agora' }).click();
    await loginViaUi(page, user);
  });
});
