import { test, expect } from '@playwright/test';

import { applySession, createConfirmedUser } from './helpers';

test.describe('navbar do desktop (#558)', () => {
  test('Publicar é item de menu, sino tem rótulo Notificações e o painel abre @smoke', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop-chromium',
      'a navbar de itens é do desktop; no celular quem manda é a barra inferior',
    );
    const user = await createConfirmedUser('navdesktop');
    await applySession(page, user);
    await page.goto('/feed');

    // Sem a pílula antiga: publicar é um item de menu como os
    // demais (ícone + rótulo "Publicar").
    const publish = page.getByRole('button', { name: 'Publicar' });
    await expect(publish).toBeVisible();
    await expect(
      page.getByRole('button', { name: /nova publicação/i }),
    ).toHaveCount(0);

    // O sino ganhou o rótulo "Notificações" embaixo do ícone, no
    // mesmo padrão dos outros itens, e o painel abre por ele.
    const bell = page.getByRole('button', { name: /notificações/i }).first();
    await expect(bell).toBeVisible();
    await expect(bell).toContainText('Notificações');
    await bell.click();
    await expect(
      page.getByRole('menu', { name: /notificações/i }),
    ).toBeVisible();
    await page.keyboard.press('Escape');

    // Publicar abre o criar publicação, como a pílula abria.
    await publish.click();
    await expect(
      page.getByRole('dialog', { name: /criar publicação/i }),
    ).toBeVisible();
  });
});
