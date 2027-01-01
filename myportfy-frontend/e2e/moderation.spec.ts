import { test, expect, type Locator, type Page } from '@playwright/test';
import {
  addPhotoToPost,
  applySession,
  createConfirmedUser,
  createPostViaApi,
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

/**
 * Jornada de denúncia (#262): denunciar publicação pela bandeira na
 * linha de ações (#546) com motivo da lista fechada; segunda
 * denúncia do mesmo usuário é idempotente (mesma confirmação, sem
 * oráculo); fila de moderação não abre para usuário comum.
 */
test.describe('denúncia e moderação', () => {
  test('denunciar publicação pela bandeira @smoke', async ({ page }) => {
    const author = await createConfirmedUser('autor');
    const visitor = await createConfirmedUser('visitante');
    const title = `Post para denunciar ${author.username}`;
    await createPostViaApi(author, {
      title,
      content: 'Conteúdo para denunciar.',
    });

    await applySession(page, visitor);
    await page.goto('/feed?scope=general');
    const card = page.locator('article').filter({ hasText: title }).first();
    await expect(card).toBeVisible({ timeout: 20_000 });

    await card.getByRole('button', { name: 'Denunciar publicação' }).click();
    const dialog = page.getByRole('dialog', { name: 'Denunciar publicação' });
    await expect(dialog).toBeVisible({ timeout: 20_000 });
    // Foco entra no diálogo e Esc fecha devolvendo o foco.
    await expect(dialog.locator(':focus')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await card.getByRole('button', { name: 'Denunciar publicação' }).click();
    await expect(dialog).toBeVisible({ timeout: 20_000 });
    await dialog.getByLabel('Spam').check();
    await dialog
      .getByLabel('Detalhes da denúncia (opcional)')
      .fill('Parece spam repetido.');
    await dialog.getByRole('button', { name: 'Enviar denúncia' }).click();
    await expect(page.getByText(/denúncia enviada/i).last()).toBeVisible({
      timeout: 20_000,
    });
    await expect(dialog).toHaveCount(0);

    // Denunciar de novo: idempotente, mesma confirmação da primeira.
    await card.getByRole('button', { name: 'Denunciar publicação' }).click();
    await expect(dialog).toBeVisible({ timeout: 20_000 });
    await dialog.getByRole('button', { name: 'Enviar denúncia' }).click();
    await expect(page.getByText(/denúncia enviada/i).last()).toBeVisible({
      timeout: 20_000,
    });
    await expect(dialog).toHaveCount(0);

    // Fila é só de admin: usuário comum vê a recusa, sem casos.
    await page.goto('/moderacao');
    await expect(page.getByRole('heading', { name: 'Moderação' })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText(/só para administradores/i)).toBeVisible({
      timeout: 20_000,
    });
    // Seção de ocultos restauráveis também não vaza para não-admin.
    await expect(
      page.getByRole('heading', {
        name: 'Ocultos aguardando restauração',
      }),
    ).toHaveCount(0);
  });

  test('denunciar pelo detalhe da publicação: diálogo por cima do modal e botões alcançáveis', async ({
    page,
  }) => {
    const author = await createConfirmedUser('autor');
    const visitor = await createConfirmedUser('visitante');
    const title = `Post para denunciar no detalhe ${author.username}`;
    const id = await createPostViaApi(author, {
      title,
      content: 'Conteúdo para denunciar pelo detalhe.',
    });
    // Com foto: a denúncia desta jornada é no detalhe com foto
    // (no PC, o modal de duas colunas da #1109).
    await addPhotoToPost(author, id);

    await applySession(page, visitor);
    await page.goto(`/post/${id}`);
    const detail = detailScope(page);
    await expect(detail).toBeVisible({ timeout: 20_000 });
    await detail.getByRole('button', { name: 'Denunciar publicação' }).click();

    const dialog = page.getByRole('dialog', { name: 'Denunciar publicação' });
    await expect(dialog).toBeVisible({ timeout: 20_000 });
    // O diálogo fica por cima do detalhe (modal no PC, página no
    // celular desde a #1156) e cabe na viewport:
    // o botão de enviar é atingível (rolando o diálogo, se preciso).
    const send = dialog.getByRole('button', { name: 'Enviar denúncia' });
    await send.scrollIntoViewIfNeeded();
    await expect(send).toBeVisible();
    await dialog.getByLabel('Spam').check();
    await send.click();
    await expect(page.getByText(/denúncia enviada/i).last()).toBeVisible({
      timeout: 20_000,
    });
    await expect(dialog).toHaveCount(0);
  });

  // Regressão da #689 (auditoria #734): no celular o diálogo de
  // denúncia era mais alto que a viewport e não rolava — título
  // cortado no topo e botões fora da tela, inalcançáveis.
  test('diálogo de denúncia cabe na viewport do celular e os botões são alcançáveis', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const author = await createConfirmedUser('autormovel');
    const visitor = await createConfirmedUser('visitantemovel');
    const title = `Post para denunciar no celular ${author.username}`;
    await createPostViaApi(author, {
      title,
      content: 'Conteúdo para denunciar no celular.',
    });

    await applySession(page, visitor);
    await page.goto('/feed?scope=general');
    const card = page.locator('article').filter({ hasText: title }).first();
    await expect(card).toBeVisible({ timeout: 20_000 });
    await card.getByRole('button', { name: 'Denunciar publicação' }).click();
    const dialog = page.getByRole('dialog', { name: 'Denunciar publicação' });
    await expect(dialog).toBeVisible({ timeout: 20_000 });

    // A caixa do diálogo inteira cabe na viewport do celular.
    const box = await dialog.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(box!.y + box!.height).toBeLessThanOrEqual(844);

    // Rolando o próprio diálogo (não a página), os botões finais
    // entram na viewport — antes da correção, eram inalcançáveis.
    await dialog.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    for (const name of ['Cancelar', 'Enviar denúncia']) {
      const button = dialog.getByRole('button', { name });
      await expect(button).toBeVisible();
      const buttonBox = await button.boundingBox();
      expect(buttonBox).not.toBeNull();
      expect(buttonBox!.y).toBeGreaterThanOrEqual(0);
      expect(buttonBox!.y + buttonBox!.height).toBeLessThanOrEqual(844);
    }
  });
});
