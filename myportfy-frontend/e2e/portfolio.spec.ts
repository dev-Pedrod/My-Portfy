import { test, expect } from '@playwright/test';
import { applySession, createConfirmedUser } from './helpers';

test.describe('editor de portfólio', () => {
  test('alterar título, salvar, recarregar e ver o público igual ao preview @smoke', async ({
    page,
  }) => {
    const owner = await createConfirmedUser('portfolio');
    await applySession(page, owner);
    const headline = `Portfólio de ${owner.username}`;

    await page.goto('/editor');
    await page
      .getByRole('button', { name: /editar título principal/i })
      .click();
    await page.getByLabel(/título principal/i).fill(headline);
    await page.keyboard.press('Enter');

    await expect(page.getByText('Alterações pendentes')).toBeVisible();
    // Há dois "Salvar" (banner e painel de personalização).
    await page
      .getByRole('banner')
      .getByRole('button', { name: /^salvar$/i })
      .click();
    await expect(page.getByText(/^salvo$/i)).toBeVisible();

    // Persistência: recarregar o editor mantém o título salvo.
    await page.reload();
    await expect(
      page.getByRole('button', {
        name: new RegExp(`editar título principal: ${headline}`, 'i'),
      }),
    ).toBeVisible();

    // Preview do editor e página pública mostram o mesmo título.
    await page.getByRole('button', { name: /pré-visualizar/i }).click();
    await expect(page.getByRole('heading', { name: headline })).toBeVisible();

    await page.goto(`/${owner.username}`);
    await expect(page.getByRole('heading', { name: headline })).toBeVisible();
    // Visitante/dono na página pública não vê controles de edição inline.
    await expect(
      page.getByRole('button', { name: /editar título principal/i }),
    ).toHaveCount(0);
  });
});

test.describe('largura das caixas de título e texto', () => {
  test('slider de largura salva e o público respeita @smoke', async ({
    page,
  }) => {
    const owner = await createConfirmedUser('largura');
    await applySession(page, owner);

    await page.goto('/editor');
    const slider = page.getByLabel(
      /largura texto da seção sobre em porcentagem/i,
    );
    await slider.scrollIntoViewIfNeeded();
    await slider.fill('50');
    await expect(page.getByText('50%').first()).toBeVisible();

    await page
      .getByRole('banner')
      .getByRole('button', { name: /^salvar$/i })
      .click();
    await expect(page.getByText(/^salvo$/i)).toBeVisible();

    await page.goto(`/${owner.username}`);
    const about = page.locator('#pf-about');
    await expect(about).toBeVisible({ timeout: 20_000 });
    const ratio = await about.evaluate((section) => {
      const lead = section.querySelector('.pf-text-box');
      if (!lead) return 1;
      const sectionBox = section.getBoundingClientRect();
      const leadBox = lead.getBoundingClientRect();
      const style = getComputedStyle(section);
      const contentWidth =
        sectionBox.width -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight);
      return leadBox.width / contentWidth;
    });
    expect(ratio).toBeGreaterThan(0.4);
    expect(ratio).toBeLessThan(0.6);
  });
});
