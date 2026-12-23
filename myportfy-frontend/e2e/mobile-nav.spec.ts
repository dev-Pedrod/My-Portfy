import { test, expect } from '@playwright/test';

import { applySession, createConfirmedUser } from './helpers';

test.describe('barra inferior do celular (#542)', () => {
  test('barra com 5 itens no feed e some com o composer aberto @smoke', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'mobile-chromium',
      'a barra inferior é só do celular',
    );
    const author = await createConfirmedUser('navmovel');
    await applySession(page, author);
    await page.goto('/feed');

    const bar = page.getByRole('navigation', { name: /navegação inferior/i });
    await expect(bar).toBeVisible();
    await expect(bar.getByRole('link', { name: /comunidade/i })).toBeVisible();
    await expect(bar.getByRole('link', { name: /portfólio/i })).toBeVisible();
    await expect(bar.getByText('Avisos')).toBeVisible();
    await expect(bar.getByRole('link', { name: /perfil/i })).toBeVisible();

    // O criar da barra abre o composer; com o diálogo aberto, a barra some.
    await bar.getByRole('button', { name: /nova publicação/i }).click();
    await expect(
      page.getByRole('dialog', { name: /criar publicação/i }),
    ).toBeVisible();
    await expect(bar).toBeHidden();
  });
});
