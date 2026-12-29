import { test, expect } from '@playwright/test';

import { applySession, createUnconfirmedUser } from './helpers';

// Regressão da #1052: conta recém-criada, sem confirmar o e-mail,
// via "Não foi possível carregar o feed/perfil" — o gate devolve
// 403 EMAIL_NOT_CONFIRMED e a tela tem que mostrar o estado de
// confirmação pendente, com o reenvio, nas duas leituras.
test.describe('gate de e-mail confirmado nas leituras (#1052)', () => {
  test('feed e perfil mostram o estado de confirmação, não erro de carregamento @smoke', async ({
    page,
  }) => {
    const user = await createUnconfirmedUser('gate');
    await applySession(page, user);

    await page.goto('/feed');
    await expect(
      page.getByText(/você precisa confirmar seu e-mail/i),
    ).toBeVisible({ timeout: 20_000 });
    await expect(
      page.getByRole('button', { name: /reenviar e-mail de confirmação/i }),
    ).toBeVisible();
    await expect(
      page.getByText(/não foi possível carregar o feed/i),
    ).toHaveCount(0);

    await page.goto(`/u/${user.username}`);
    await expect(
      page.getByText(/você precisa confirmar seu e-mail/i),
    ).toBeVisible({ timeout: 20_000 });
    await expect(
      page.getByText(/não foi possível carregar o perfil/i),
    ).toHaveCount(0);
  });
});
