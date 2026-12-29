import { test, expect } from '@playwright/test';

import {
  PASSWORD,
  applySession,
  confirmationLinkFromMailpit,
  createConfirmedUser,
  createUnconfirmedUser,
  emailChangeConfirmationLinkFromMailpit,
  emailChangeReleaseLinkFromMailpit,
} from './helpers';

// Jornadas da #1082: o clique no link do e-mail costuma acontecer
// num navegador cuja sessão morreu (usuário salvo no aparelho,
// cookie nenhum). A página de destino tem que concluir a própria
// ação e mostrar o sucesso — antes, a expiração da sessão local
// arrastava ao login no meio do clique, o token de uso único era
// consumido pela chamada pública e o retorno pós-login mostrava
// "Este link não vale mais" em vez do sucesso.
test.describe('destino de link de e-mail com a sessão morta (#1082)', () => {
  test('link de liberação da troca abre sem sessão e mostra o sucesso @smoke', async ({
    page,
  }) => {
    const user = await createConfirmedUser('frio');
    const newEmail = `${user.username}.novo@example.com`;
    await applySession(page, user);

    // Pede a troca logado, como no uso real.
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

    const releaseLink = await emailChangeReleaseLinkFromMailpit(user.email);

    // A sessão morre antes do clique: some o cookie, fica só o
    // usuário salvo que o front restaura na abertura.
    await page.context().clearCookies();
    await page.goto(releaseLink);

    // A página fica e mostra o próprio desfecho: nada de ida ao
    // login nem de "sessão expirou".
    await expect(page).toHaveURL(/\/confirmar-troca-email\//);
    await expect(page.getByText(/troca liberada/i)).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText(/sua sessão expirou/i)).toHaveCount(0);

    // A confirmação no e-mail novo conclui a troca.
    const confirmLink = await emailChangeConfirmationLinkFromMailpit(newEmail);
    await page.goto(confirmLink);
    await expect(page.getByText(/novo e-mail confirmado/i)).toBeVisible({
      timeout: 20_000,
    });
  });

  test('link de confirmação de conta abre sem sessão e mostra o sucesso @smoke', async ({
    page,
  }) => {
    const user = await createUnconfirmedUser('frioconf');
    await applySession(page, user);
    const link = await confirmationLinkFromMailpit(user.email);

    await page.context().clearCookies();
    await page.goto(link);

    await expect(page).toHaveURL(/\/confirmar-email\//);
    await expect(page.getByText(/e-mail confirmado/i)).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText(/sua sessão expirou/i)).toHaveCount(0);
  });
});
