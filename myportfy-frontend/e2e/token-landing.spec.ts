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
    // login nem de "sessão expirou". O clique no botão é quem
    // consome o token (#1225).
    await expect(page).toHaveURL(/\/confirmar-troca-email\//);
    await page.getByRole('button', { name: 'Liberar troca' }).click();
    await expect(page.getByText(/troca liberada/i)).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText(/sua sessão expirou/i)).toHaveCount(0);

    // A confirmação no e-mail novo conclui a troca.
    const confirmLink = await emailChangeConfirmationLinkFromMailpit(newEmail);
    await page.goto(confirmLink);
    await page.getByRole('button', { name: 'Confirmar novo e-mail' }).click();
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
    await page.getByRole('button', { name: 'Confirmar e-mail' }).click();
    await expect(page.getByText(/e-mail confirmado/i)).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText(/sua sessão expirou/i)).toHaveCount(0);
  });
});

// Jornadas da #1101: as páginas de retorno ganharam o desenho
// aprovado — textos de uma linha e a ação principal como botão.
// O sucesso confere a frase curta de cada página; o link inválido
// confere o erro curto, o destino principal como botão e o
// "Voltar para entrar" como link de texto.
test.describe('páginas de retorno com textos curtos e botão (#1101)', () => {
  test('sucesso da confirmação de conta mostra o texto de uma linha @smoke', async ({
    page,
  }) => {
    const user = await createUnconfirmedUser('curto');
    const link = await confirmationLinkFromMailpit(user.email);

    await page.goto(link);
    await page.getByRole('button', { name: 'Confirmar e-mail' }).click();

    await expect(
      page.getByText('Sua conta está pronta para usar.'),
    ).toBeVisible({ timeout: 20_000 });
    await expect(
      page.getByRole('link', { name: 'Ir para o feed' }),
    ).toBeVisible();
  });

  test('sucesso da liberação da troca mostra o texto de uma linha @smoke', async ({
    page,
  }) => {
    const user = await createConfirmedUser('curtolib');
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

    const releaseLink = await emailChangeReleaseLinkFromMailpit(user.email);
    await page.goto(releaseLink);
    await page.getByRole('button', { name: 'Liberar troca' }).click();

    await expect(
      page.getByText('Enviamos a confirmação para o e-mail novo.'),
    ).toBeVisible({ timeout: 20_000 });
    await expect(
      page.getByRole('link', { name: 'Ir para o feed' }),
    ).toBeVisible();

    // A confirmação no e-mail novo mostra a frase curta dela.
    const confirmLink = await emailChangeConfirmationLinkFromMailpit(newEmail);
    await page.goto(confirmLink);
    await page.getByRole('button', { name: 'Confirmar novo e-mail' }).click();
    await expect(page.getByText('Seu login já usa o e-mail novo.')).toBeVisible(
      { timeout: 20_000 },
    );
  });

  test('link inválido mostra o erro curto, o destino como botão e o voltar como texto @smoke', async ({
    page,
  }) => {
    await page.goto('/confirmar-email/token-que-nao-existe');

    // #1225: o erro só aparece depois do clique de confirmação;
    // abrir a página mostra o botão, sem consumir nada.
    await page.getByRole('button', { name: 'Confirmar e-mail' }).click();
    await expect(
      page.getByRole('heading', { name: 'Este link não vale mais' }),
    ).toBeVisible({ timeout: 20_000 });
    await expect(
      page.getByText('O link expirou ou já foi usado.'),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Ir para o feed' }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Voltar para entrar' }),
    ).toBeVisible();
  });

  test('link inválido da troca mostra o erro curto e o destino para as Configurações @smoke', async ({
    page,
  }) => {
    await page.goto('/confirmar-novo-email/token-que-nao-existe');

    await page.getByRole('button', { name: 'Confirmar novo e-mail' }).click();
    await expect(
      page.getByRole('heading', { name: 'Este link não vale mais' }),
    ).toBeVisible({ timeout: 20_000 });
    await expect(
      page.getByText('O link expirou ou já foi usado.'),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Ir para as Configurações' }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Voltar para entrar' }),
    ).toBeVisible();
  });
});
