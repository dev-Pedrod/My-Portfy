import { test, expect } from '@playwright/test';
import {
  API_URL,
  applySession,
  createConfirmedUser,
  createPostViaApi,
  ensurePortfolioViaApi,
} from './helpers';

test.describe('busca e notificações', () => {
  test('busca encontra usuário, publicação e portfólio @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('busca');
    const term = `termo${author.username}`;
    await createPostViaApi(author, {
      title: `Achado ${term}`,
      content: `Conteúdo pesquisável ${term}`,
    });
    await ensurePortfolioViaApi(author);
    await applySession(page, author);

    await page.goto(`/busca?q=${encodeURIComponent(term)}`);
    await expect(page.getByText(`Achado ${term}`)).toBeVisible();

    await page.goto(
      `/busca?q=${encodeURIComponent(author.username)}&type=users`,
    );
    await expect(page.getByText(`@${author.username}`).first()).toBeVisible();

    await page.goto(
      `/busca?q=${encodeURIComponent(author.username)}&type=portfolios`,
    );
    await expect(
      page
        .getByRole('region', { name: /portfólios/i })
        .getByText(`@${author.username}`),
    ).toBeVisible();
  });

  test('notificação de comentário abre o post pelo deep link @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('notificado');
    const visitor = await createConfirmedUser('comentarista');
    const title = `Notificar ${author.username}`;
    const id = await createPostViaApi(author, {
      title,
      content: 'Publicação que recebe comentário de outra pessoa.',
    });
    // O link real da interface usa o identificador público (UUID).
    const detail = await fetch(`${API_URL}/posts/${id}`, {
      headers: { Cookie: author.cookieHeader },
    });
    const { publicId } = (await detail.json()) as { publicId: string };
    expect(publicId).toBeTruthy();

    // Visitante comenta pela tela.
    await applySession(page, visitor);
    await page.goto(`/post/${id}`);
    const dialog = page.getByRole('dialog', { name: /publicação/i });
    await dialog
      .getByLabel(/novo comentário/i)
      .fill('Comentário que gera notificação');
    await dialog.getByRole('button', { name: /^comentar$/i }).click();
    await expect(
      dialog.getByText('Comentário que gera notificação'),
    ).toBeVisible();

    // Autor abre o sino e clica na notificação: cai no post/comentário.
    await applySession(page, author);
    await page.goto('/feed?notifications=1');
    const bell = page.getByRole('button', { name: /notificações/i }).first();
    await expect(bell).toBeVisible();
    const menu = page.getByRole('menu', { name: /notificações/i });
    if (!(await menu.isVisible().catch(() => false))) {
      await bell.click();
    }
    await menu
      .getByRole('button', {
        name: new RegExp(`comentou na sua publicação.*${title}`, 'i'),
      })
      .click();
    // Deep link com o publicId do post e o publicId do comentário
    // (#571) — nunca a home, nunca id sequencial.
    await expect(page).toHaveURL(
      new RegExp(
        `/post/${publicId}\\?comment=[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}`,
      ),
    );
    // O modal do post abre pelo deep link já mostrando o comentário
    // da notificação (#607: a lista de comentários lê o contrato
    // plano da #606).
    const openedDialog = page.getByRole('dialog', { name: /publicação/i });
    await expect(openedDialog).toBeVisible();
    await expect(
      openedDialog.getByText('Comentário que gera notificação'),
    ).toBeVisible();
  });
});
