import { test, expect } from '@playwright/test';

import {
  PASSWORD,
  SEED_POST_TITLE,
  applySession,
  confirmationLinkFromMailpit,
  createConfirmedUser,
  createUnconfirmedUser,
  emailChangeConfirmationLinkFromMailpit,
  emailChangeReleaseLinkFromMailpit,
} from './helpers';

// Jornadas da #1057: a leitura é livre sem confirmação (o aviso
// amigável fica por cima do conteúdo), a escrita segue barrada e
// a troca de e-mail pendente conclui pelos links — sem
// confirmação, pelo link do e-mail novo; com confirmação, com a
// liberação do e-mail antigo antes (Modelo B). A página de
// confirmação de conta é a do front, não a resposta crua da API.
test.describe('e-mail não confirmado e troca de e-mail (#1057)', () => {
  test('sem confirmar, navega no feed e no próprio perfil com o aviso por cima; postar mostra o aviso @smoke', async ({
    page,
  }) => {
    const user = await createUnconfirmedUser('nav');
    await applySession(page, user);

    await page.goto('/feed');
    // O conteúdo carrega: a leitura não é mais barrada.
    await expect(page.getByText(SEED_POST_TITLE)).toBeVisible({
      timeout: 20_000,
    });
    await expect(
      page.getByText(/não foi possível carregar o feed/i),
    ).toHaveCount(0);
    // O aviso amigável fica por cima, com destino e as duas ações.
    await expect(page.getByText(/enviamos o link para/i)).toBeVisible();
    await expect(
      page.getByRole('button', { name: /reenviar e-mail/i }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: /trocar e-mail/i }),
    ).toBeVisible();

    await page.goto(`/u/${user.username}`);
    await expect(
      page.getByRole('heading', { name: user.fullName }),
    ).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(/enviamos o link para/i)).toBeVisible();
    await expect(
      page.getByText(/não foi possível carregar o perfil/i),
    ).toHaveCount(0);

    // Escrever segue barrado: publicar mostra o aviso no modal.
    await page.goto('/feed');
    await page
      .getByRole('button', { name: /criar publicação/i })
      .first()
      .click();
    const dialog = page.getByRole('dialog');
    await dialog
      .getByRole('textbox', { name: /^título$/i })
      .fill('Post sem confirmação');
    await dialog
      .getByRole('textbox', { name: /conteúdo da publicação/i })
      .fill('Tentativa de publicar sem confirmar o e-mail.');
    await dialog.getByRole('button', { name: /^publicar$/i }).click();
    await expect(dialog.getByText(/confirmar seu e-mail/i)).toBeVisible({
      timeout: 20_000,
    });
  });

  test('página de confirmação de conta a partir do link do e-mail', async ({
    page,
  }) => {
    const user = await createUnconfirmedUser('conf');
    await applySession(page, user);

    const link = await confirmationLinkFromMailpit(user.email);
    await page.goto(link);
    await expect(page.getByText(/e-mail confirmado/i)).toBeVisible({
      timeout: 20_000,
    });

    // Confirmada, o aviso some do feed sem novo login.
    await page.goto('/feed');
    await expect(page.getByText(SEED_POST_TITLE)).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText(/enviamos o link para/i)).toHaveCount(0);
  });

  test('troca sem confirmação conclui pelo link do e-mail novo', async ({
    page,
  }) => {
    const user = await createUnconfirmedUser('troca1');
    const newEmail = `${user.username}.novo@example.com`;
    await applySession(page, user);

    await page.goto('/settings');
    await page.getByRole('button', { name: /trocar e-mail/i }).click();
    await page.getByLabel(/novo e-mail/i).fill(newEmail);
    const form = page.locator('form', {
      has: page.getByLabel(/novo e-mail/i),
    });
    await form.getByLabel('Senha atual', { exact: true }).fill(PASSWORD);
    await form.getByRole('button', { name: /enviar link da troca/i }).click();
    await expect(page.getByText(/link de confirmação para/i)).toBeVisible({
      timeout: 20_000,
    });

    const link = await emailChangeConfirmationLinkFromMailpit(newEmail);
    await page.goto(link);
    await expect(page.getByText(/novo e-mail confirmado/i)).toBeVisible({
      timeout: 20_000,
    });

    // A troca valeu e a conta confirmou junto: Configurações
    // mostram o e-mail novo e o aviso sumiu do feed.
    await page.goto('/settings');
    await expect(page.getByText(newEmail).first()).toBeVisible({
      timeout: 20_000,
    });
    await page.goto('/feed');
    await expect(page.getByText(/enviamos o link para/i)).toHaveCount(0);
  });

  test('troca com confirmação exige a liberação do e-mail antigo', async ({
    page,
  }) => {
    const user = await createConfirmedUser('troca2');
    const newEmail = `${user.username}.novo@example.com`;
    await applySession(page, user);

    await page.goto('/settings');
    await page.getByRole('button', { name: /trocar e-mail/i }).click();
    await page.getByLabel(/novo e-mail/i).fill(newEmail);
    const form = page.locator('form', {
      has: page.getByLabel(/novo e-mail/i),
    });
    await form.getByLabel('Senha atual', { exact: true }).fill(PASSWORD);
    await form.getByRole('button', { name: /enviar link da troca/i }).click();
    await expect(page.getByText(/link de liberação para/i)).toBeVisible({
      timeout: 20_000,
    });

    // O link de liberação chega no e-mail ATUAL; o de confirmação
    // só parte depois dele, para o e-mail novo.
    const releaseLink = await emailChangeReleaseLinkFromMailpit(user.email);
    await page.goto(releaseLink);
    await expect(page.getByText(/troca liberada/i)).toBeVisible({
      timeout: 20_000,
    });

    const confirmLink = await emailChangeConfirmationLinkFromMailpit(newEmail);
    await page.goto(confirmLink);
    await expect(page.getByText(/novo e-mail confirmado/i)).toBeVisible({
      timeout: 20_000,
    });

    await page.goto('/settings');
    await expect(page.getByText(newEmail).first()).toBeVisible({
      timeout: 20_000,
    });
  });
});
