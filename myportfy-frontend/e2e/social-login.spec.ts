import { expect, test } from '@playwright/test';

import { applySession, createConfirmedUser, newUser } from './helpers';

/**
 * Login social (#458) com o provedor falso do perfil e2e: a página
 * do provedor é servida pelo próprio back e o fluxo inteiro
 * (início → provedor → callback) atravessa o proxy /api, como em
 * produção. Cada cenário usa e-mail/identificador únicos.
 */

// Jornadas de login social partem deslogadas, sem o estado salvo:
// com a sessão semente ativa, o /signin redireciona ao feed (#641)
// e o link do provedor nunca aparece. A jornada de vínculo em
// Configurações aplica a própria sessão via applySession.
test.use({ storageState: { cookies: [], origins: [] } });

function fakeIdentity(label: string) {
  const user = newUser(label);
  return { email: user.email, sub: `fake-${user.username}` };
}

async function completeFakeProvider(
  page: import('@playwright/test').Page,
  identity: { email: string; sub: string },
  verified: boolean,
) {
  await expect(
    page.getByRole('heading', { name: 'Provedor falso de testes' }),
  ).toBeVisible();
  await page.getByLabel('E-mail', { exact: true }).fill(identity.email);
  await page.getByLabel(/identificador/i).fill(identity.sub);
  if (verified) {
    await page.getByLabel(/verificado/i).check();
  }
  await page.getByRole('button', { name: 'Continuar' }).click();
}

test.describe('login social com provedor falso (#458)', () => {
  test('cadastro com e-mail verificado entra direto e o login repete na mesma conta @smoke', async ({
    page,
  }) => {
    const identity = fakeIdentity('social');

    await page.goto('/signin');
    await page
      .getByRole('link', { name: /continuar com provedor de testes/i })
      .click();
    await completeFakeProvider(page, identity, true);
    await expect(page).toHaveURL(/\/feed/);

    // A conta criada usa o nome de usuário sugerido (parte local do
    // e-mail): /settings redireciona para o perfil dele.
    const username = identity.email.split('@')[0];
    await page.goto('/settings');
    await expect(page).toHaveURL(new RegExp(`/u/${username}`));

    // Segunda vez com a mesma identidade: login na mesma conta,
    // sem duplicar (o nome de usuário sugerido é o mesmo). O segundo
    // login simula um navegador novo: sem cookies e sem o usuário
    // salvo no storage — com sessão reconhecida, o /signin nem
    // mostraria o formulário (#641).
    await page.context().clearCookies();
    await page.evaluate(() => localStorage.clear());
    await page.goto('/signin');
    await page
      .getByRole('link', { name: /continuar com provedor de testes/i })
      .click();
    await completeFakeProvider(page, identity, true);
    await expect(page).toHaveURL(/\/feed/);
    await page.goto('/settings');
    await expect(page).toHaveURL(new RegExp(`/u/${username}`));
  });

  test('no cadastro, o botão social é só ícone e entra pelo nome acessível (#1051) @smoke', async ({
    page,
  }) => {
    const identity = fakeIdentity('cadastroicone');

    await page.goto('/signup');
    const providerLink = page.getByRole('link', {
      name: /continuar com provedor de testes/i,
    });
    await expect(providerLink).toBeVisible();
    // Só o ícone: nenhum texto visível dentro do botão; o nome
    // acessível é o "Continuar com …" da aria-label (#1051).
    expect(await providerLink.textContent()).toBe('');
    await expect(providerLink.locator('svg')).toBeVisible();
    await providerLink.click();
    await completeFakeProvider(page, identity, true);
    await expect(page).toHaveURL(/\/feed/);
  });

  test('primeiro acesso, sem storage salvo, termina no feed @smoke', async ({
    browser,
  }) => {
    const identity = fakeIdentity('primeiroacesso');
    // Navegador novo de verdade: contexto sem cookies e sem origins
    // salvas — nada de usuário no localStorage. É o cenário do #641:
    // a guarda decidia antes de o /users/me reconhecer a sessão do
    // cookie e prendia a pessoa, já logada, na tela de login.
    const context = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    const page = await context.newPage();
    try {
      await page.goto('/signin');
      await page
        .getByRole('link', { name: /continuar com provedor de testes/i })
        .click();
      await completeFakeProvider(page, identity, true);
      await expect(page).toHaveURL(/\/feed/);
      // A interface logada, e não só a URL, prova que a sessão foi
      // reconhecida: abas do feed, entrada de criação e um cartão
      // renderizado. A publicação semente não serve aqui: o feed
      // geral é compartilhado pela suíte e a primeira página muda
      // com os posts criados pelos testes anteriores.
      await expect(
        page.getByRole('button', { name: 'Geral', exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Seguindo', exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Criar publicação', exact: true }),
      ).toBeVisible();
      await expect(page.locator('article').first()).toBeVisible({
        timeout: 20_000,
      });
    } finally {
      await context.close();
    }
  });

  test('e-mail verificado de conta existente entra direto e vincula', async ({
    page,
  }) => {
    const existing = await createConfirmedUser('vinculoauto');
    await page.goto('/signin');
    await page
      .getByRole('link', { name: /continuar com provedor de testes/i })
      .click();
    await completeFakeProvider(
      page,
      { email: existing.email, sub: `fake-auto-${existing.username}` },
      true,
    );

    // Entra na conta existente e o vínculo fica gravado: nas
    // Configurações o provedor aparece conectado.
    await expect(page).toHaveURL(/\/feed/);
    await page.goto(`/u/${existing.username}?aba=configuracoes`);
    await expect(page.getByText(/conectado em/i)).toBeVisible();
  });

  test('conflito de e-mail não verificado não entra nem mistura contas', async ({
    page,
  }) => {
    const existing = await createConfirmedUser('conflito');
    await page.goto('/signin');
    await page
      .getByRole('link', { name: /continuar com provedor de testes/i })
      .click();
    await completeFakeProvider(
      page,
      { email: existing.email, sub: `fake-outro-${existing.username}` },
      false,
    );

    await expect(page).toHaveURL(/\/signin\?external=conflict/);
    await expect(
      page.getByText(/já existe uma conta com o e-mail desse provedor/i),
    ).toBeVisible();
  });

  test('vincula e desvincula em Configurações > Contas conectadas', async ({
    page,
  }) => {
    const user = await createConfirmedUser('vinculo');
    await applySession(page, user);
    await page.goto(`/u/${user.username}?aba=configuracoes`);

    await page.getByRole('link', { name: 'Conectar' }).click();
    await completeFakeProvider(
      page,
      { email: `social-${user.email}`, sub: `fake-link-${user.username}` },
      true,
    );

    await expect(page).toHaveURL(/aba=configuracoes/);
    await expect(page.getByText(/conectado em/i)).toBeVisible();
    await page.getByRole('button', { name: 'Desconectar' }).click();
    await expect(page.getByText('Não conectado')).toBeVisible();
  });
});
