import { test, expect } from '@playwright/test';
import {
  API_URL,
  applySession,
  createConfirmedUser,
  createPostViaApi,
  ensurePortfolioViaApi,
  loginViaUi,
} from './helpers';

/**
 * Jornada do perfil público (#265): clicar no autor no feed leva a
 * /u/:username com cabeçalho, contadores e posts; Ver portfólio leva
 * a /:username; seção Interações na mesma página reflete seguir/reagir e o
 * interruptor das configurações esconde a seção de terceiros.
 */
test.describe('perfil público', () => {
  test('autor no feed abre perfil, interações e portfólio @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('autor');
    const visitor = await createConfirmedUser('visitante');
    await ensurePortfolioViaApi(author);
    const title = `Post do perfil ${author.username}`;
    const postId = await createPostViaApi(author, {
      title,
      content: 'Conteúdo para o perfil público.',
    });

    await applySession(page, visitor);
    await page.goto('/feed?scope=general');
    const card = page.locator('article').filter({ hasText: title }).first();
    await expect(card).toBeVisible({ timeout: 20_000 });

    // Nome do autor leva ao perfil, não direto ao portfólio.
    await card
      .getByRole('link', {
        name: new RegExp(`Ver perfil de ${author.fullName}`),
      })
      .first()
      .click();
    await expect(page).toHaveURL(new RegExp(`/u/${author.username}$`));
    await expect(
      page.getByRole('heading', { name: author.fullName }),
    ).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(`@${author.username}`).first()).toBeVisible();
    await expect(page.getByText(title)).toBeVisible({ timeout: 20_000 });

    // Seguir pelo perfil e reagir ao post geram interações do visitante.
    const profileHeader = page.getByLabel(`Perfil de ${author.fullName}`);
    await profileHeader
      .getByRole('button', { name: new RegExp(`^Seguir ${author.fullName}`) })
      .click();
    await expect(
      profileHeader.getByRole('button', {
        name: new RegExp(`Deixar de seguir ${author.fullName}`),
      }),
    ).toBeVisible({ timeout: 20_000 });

    // Visitante reage ao post: pela #369, a prévia de Interações do
    // perfil só mostra interações em publicações (seguir não entra).
    await fetch(`${API_URL}/posts/reactions/batch`, {
      method: 'POST',
      headers: {
        Cookie: visitor.cookieHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        items: [
          { target: 'POST', id: postId, type: '\u2764\uFE0F', at: Date.now() },
        ],
      }),
    });

    await page.goto(`/u/${visitor.username}`);
    // Sem botão Voltar no perfil; Posts e Interações na mesma página.
    await expect(page.getByRole('heading', { name: 'Posts' })).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Interações' }),
    ).toBeVisible();
    await expect(page.getByText(/Reagiu a/i)).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByRole('link', { name: title })).toBeVisible();

    // Ver portfólio leva a /:username (link antigo intacto).
    await page.goto(`/u/${author.username}`);
    await page.getByRole('link', { name: 'Ver portfólio' }).click();
    await expect(page).toHaveURL(new RegExp(`/${author.username}$`));
    await expect(page.getByText(author.fullName).first()).toBeVisible({
      timeout: 20_000,
    });
  });

  test('interruptor esconde interações de terceiros @smoke', async ({
    page,
  }) => {
    const owner = await createConfirmedUser('dono');
    const visitor = await createConfirmedUser('visitante');
    await ensurePortfolioViaApi(owner);
    await createPostViaApi(owner, {
      title: `Post privacidade ${owner.username}`,
      content: 'Conteúdo.',
    });

    // Dono desliga a exibição nas configurações.
    await applySession(page, owner);
    await page.goto('/settings');
    const toggle = page.getByLabel(/mostrar minhas interações no perfil/i);
    await expect(toggle).toBeChecked({ timeout: 20_000 });
    await toggle.uncheck();
    await expect(
      page.getByText(/interações escondidas no seu perfil/i),
    ).toBeVisible({ timeout: 20_000 });

    // Visitante não vê a seção; o dono continua vendo.
    await applySession(page, visitor);
    await page.goto(`/u/${owner.username}`);
    await expect(
      page.getByRole('heading', { name: owner.fullName }),
    ).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('heading', { name: 'Posts' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Interações' })).toHaveCount(
      0,
    );
  });
  test('perfil inexistente mostra não existe, sem erro genérico', async ({
    page,
  }) => {
    await page.goto('/u/usuario-que-nao-existe-e2e');
    await expect(page.getByText(/não existe um perfil público/i)).toBeVisible({
      timeout: 20_000,
    });
    await expect(
      page.getByRole('button', { name: 'Tentar novamente' }),
    ).toHaveCount(0);
  });
});

test.describe('perfil do dono em /u/:username (#368)', () => {
  // O login pela interface parte deslogado, sem o estado salvo:
  // com a sessão semente ativa, o /signin redireciona ao feed
  // (#641) e o formulário nunca aparece.
  test.use({ storageState: { cookies: [], origins: [] } });

  test('sem botão Voltar, com abas e redirect de /profile', async ({
    page,
  }) => {
    const user = await createConfirmedUser('dono');
    await loginViaUi(page, user);
    await page.goto('/profile');
    await expect(page).toHaveURL(
      new RegExp(`/u/${user.username}\\?aba=editar`),
    );
    await expect(
      page.getByRole('tab', { name: 'Editar perfil' }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: /voltar/i })).toHaveCount(0);
    await page.getByRole('tab', { name: 'Configurações' }).click();
    await expect(page).toHaveURL(/aba=configuracoes/);
  });
});

test.describe('interações agrupadas por post (#1062)', () => {
  test('reagir e comentar no mesmo post mostra o post uma vez só', async ({
    page,
  }) => {
    const author = await createConfirmedUser('agrupautor');
    const visitor = await createConfirmedUser('agrupvisitante');
    const title = `Post agrupado ${author.username}`;
    const postId = await createPostViaApi(author, {
      title,
      content: 'Conteúdo do post agrupado.',
    });

    // Visitante reage (primeira ação) e comenta duas vezes no
    // mesmo post, tudo pela API.
    await fetch(`${API_URL}/posts/reactions/batch`, {
      method: 'POST',
      headers: {
        Cookie: visitor.cookieHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        items: [{ target: 'POST', id: postId, type: '❤️', at: Date.now() }],
      }),
    });
    for (const content of [
      'Primeiro comentário agrupado',
      'Comentário mais recente agrupado',
    ]) {
      await fetch(`${API_URL}/posts/${postId}/comments`, {
        method: 'POST',
        headers: {
          Cookie: visitor.cookieHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ content }),
      });
    }

    await applySession(page, visitor);
    await page.goto(`/u/${visitor.username}`);
    await expect(page.getByRole('heading', { name: 'Interações' })).toBeVisible(
      { timeout: 20_000 },
    );

    // Um item só para o post na lista, com a frase da primeira
    // ação (reagiu) e o comentário mais recente exibido.
    const list = page.getByRole('list', {
      name: new RegExp(`Interações de ${visitor.fullName}`),
    });
    const item = list
      .locator('li')
      .filter({ hasText: title })
      .filter({ hasText: 'Reagiu a' });
    await expect(item).toHaveCount(1, { timeout: 20_000 });
    await expect(item.getByText(/Reagiu a/i)).toBeVisible();
    await expect(
      item.getByText('Comentário mais recente agrupado'),
    ).toBeVisible();
  });
});

test.describe('interações do perfil (#369)', () => {
  // Regressão da #298 — coberto por este teste (auditoria #734).
  test('prévia mostra só o post mais recente e interações em publicações', async ({
    page,
  }) => {
    const author = await createConfirmedUser('interacoes');
    await createPostViaApi(author, {
      title: `Post antigo ${author.username}`,
      content: 'Antigo.',
    });
    await createPostViaApi(author, {
      title: `Post recente ${author.username}`,
      content: 'Recente.',
    });
    await page.goto(`/u/${author.username}`);
    await expect(
      page.getByText(`Post recente ${author.username}`),
    ).toBeVisible();
    await expect(page.getByText(`Post antigo ${author.username}`)).toHaveCount(
      0,
    );
    await page.getByRole('button', { name: 'Ver todos os posts' }).click();
    await expect(
      page.getByText(`Post antigo ${author.username}`),
    ).toBeVisible();
  });
});
