import { test, expect, type Locator, type Page } from '@playwright/test';

import {
  PASSWORD,
  addPhotoToPost,
  applySession,
  confirmationLinkFromMailpit,
  createConfirmedUser,
  createPostViaApi,
  createUnconfirmedUser,
  emailChangeConfirmationLinkFromMailpit,
  emailChangeReleaseLinkFromMailpit,
} from './helpers';

/**
 * Escopo do post aberto. No PC é o diálogo do detalhe (#1109);
 * no celular (até 820px) o post aberto é uma PÁGINA (#1156):
 * não há papel de diálogo e quem contém o detalhe é a casca da
 * página — a div direta do body que abriga a barra "Publicação"
 * (o botão Voltar mora nela desde a primeira pintura).
 */
function detailScope(page: Page): Locator {
  const viewport = page.viewportSize();
  if (viewport && viewport.width <= 820) {
    return page.locator('body > div:not(#root)', {
      has: page.getByRole('button', { name: 'Voltar' }),
    });
  }
  return page.getByRole('dialog', { name: /publicação/i });
}

// Post recém-publicado por um autor confirmado: é o mais novo
// do feed e aparece na primeira página mesmo com a suíte
// inteira criando posts em paralelo. O post semente é o mais
// antigo da base e sai da primeira página (20 itens) conforme
// o volume da suíte cresce, então ele não serve de prova de
// leitura nestas jornadas.
async function freshPostTitle(label: string): Promise<string> {
  const author = await createConfirmedUser(label);
  const title = `Publicação de leitura ${label} ${Date.now()}`;
  await createPostViaApi(author, {
    title,
    content: 'Conteúdo publicado para a jornada de leitura.',
  });
  return title;
}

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
    const postTitle = await freshPostTitle('leitura1');
    const user = await createUnconfirmedUser('nav');
    await applySession(page, user);

    await page.goto('/feed');
    // O conteúdo carrega: a leitura não é mais barrada.
    await expect(page.getByText(postTitle)).toBeVisible({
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

  test('trocar e-mail pelo aviso abre as configurações com o formulário aberto e visível (#1071) @smoke', async ({
    page,
  }) => {
    const user = await createUnconfirmedUser('atalho');
    await applySession(page, user);

    await page.goto('/feed');
    await page.getByRole('link', { name: /trocar e-mail/i }).click();

    // Cai no próprio perfil, na aba de configurações, com o
    // marcador da intenção já consumido (fora da URL final).
    await expect(page).toHaveURL(
      new RegExp(`/u/${user.username}\\?aba=configuracoes$`),
      { timeout: 20_000 },
    );

    // O formulário já vem aberto (o botão que abre a seção nem é
    // renderizado nesse estado) e rolado para dentro da tela,
    // sem a pessoa precisar rolar nem tocar de novo.
    const newEmailField = page.getByLabel(/novo e-mail/i);
    await expect(newEmailField).toBeVisible({ timeout: 20_000 });
    await expect(newEmailField).toBeInViewport();
    await expect(
      page.getByRole('button', { name: /^trocar e-mail$/i }),
    ).toHaveCount(0);
  });

  test('página de confirmação de conta a partir do link do e-mail', async ({
    page,
  }) => {
    const postTitle = await freshPostTitle('leitura2');
    const user = await createUnconfirmedUser('conf');
    await applySession(page, user);

    const link = await confirmationLinkFromMailpit(user.email);
    await page.goto(link);
    await expect(page.getByText(/e-mail confirmado/i)).toBeVisible({
      timeout: 20_000,
    });

    // Confirmada, o aviso some do feed sem novo login.
    await page.goto('/feed');
    await expect(page.getByText(postTitle)).toBeVisible({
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

  test('senha atual errada na troca mostra o erro no formulário e mantém a sessão (#1072)', async ({
    page,
  }) => {
    const user = await createConfirmedUser('troca3');
    const newEmail = `${user.username}.novo@example.com`;
    await applySession(page, user);

    await page.goto('/settings');
    await page.getByRole('button', { name: /trocar e-mail/i }).click();
    await page.getByLabel(/novo e-mail/i).fill(newEmail);
    const form = page.locator('form', {
      has: page.getByLabel(/novo e-mail/i),
    });
    await form.getByLabel('Senha atual', { exact: true }).fill('Errada@123');
    await form.getByRole('button', { name: /enviar link da troca/i }).click();

    // O erro da senha aparece no próprio formulário (422 com
    // INVALID_CURRENT_PASSWORD), sem cair na tela de login.
    await expect(page.getByText('A senha atual está incorreta.')).toBeVisible({
      timeout: 20_000,
    });
    await expect(page).not.toHaveURL(/\/signin/);

    // Sessão intacta: o feed abre logado, com a ação de publicar
    // visível, e nenhuma troca ficou pendente.
    await page.goto('/feed');
    await expect(
      page.getByRole('button', { name: /criar publicação/i }),
    ).toBeVisible({ timeout: 20_000 });
    await page.goto('/settings');
    await expect(page.getByText(/troca pendente para/i)).toHaveCount(0);
  });
});

// Jornada da #1068: a escrita barrada avisa NO CLIQUE, com o
// texto da ação, sem enfileirar nem aplicar — antes, a reação
// entrava no lote otimista e o aviso (com o texto de postagem)
// só vinha quando o lote era recusado pelo servidor.
test.describe('aviso de e-mail não confirmado no clique (#1068)', () => {
  test('reagir sem confirmar avisa na hora, com o texto de interagir, e não aplica @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('autoraviso');
    const postId = await createPostViaApi(author, {
      title: `Reação barrada ${author.username}`,
      content: 'Publicação para a jornada da reação sem confirmação.',
    });
    // Com foto para o detalhe abrir também no PC (#1109: post sem
    // foto não abre no desktop, e a reação desta jornada é no
    // post aberto).
    await addPhotoToPost(author, postId);
    const user = await createUnconfirmedUser('reageaviso');
    await applySession(page, user);

    await page.goto(`/post/${postId}`);
    const dialog = detailScope(page);
    await expect(dialog).toBeVisible({ timeout: 20_000 });

    const react = dialog.getByRole('button', {
      name: /reagir à publicação/i,
    });
    await expect(react).toHaveAttribute('aria-pressed', 'false');
    await react.click();

    // O aviso aparece no clique, nomeando a ação de interagir,
    // com o reenvio como texto e o X para fechar.
    await expect(dialog.getByText(/para interagir/i)).toBeVisible({
      timeout: 20_000,
    });
    await expect(
      dialog.getByRole('button', {
        name: 'Reenviar e-mail de confirmação',
      }),
    ).toBeVisible();
    // E a reação não foi aplicada: o botão segue desmarcado.
    await expect(react).toHaveAttribute('aria-pressed', 'false');

    // Round-trip: recarregar a página mantém o post sem a
    // minha reação (nada foi enfileirado nem persistido).
    await page.reload();
    const reloaded = detailScope(page);
    await expect(
      reloaded.getByRole('button', { name: /reagir à publicação/i }),
    ).toHaveAttribute('aria-pressed', 'false', { timeout: 20_000 });
  });
});
