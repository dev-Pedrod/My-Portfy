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

    await page.goto(`/p/${owner.username}`);
    await expect(page.getByRole('heading', { name: headline })).toBeVisible();
    // Visitante/dono na página pública não vê controles de edição inline.
    await expect(
      page.getByRole('button', { name: /editar título principal/i }),
    ).toHaveCount(0);
  });
});

test.describe('ajuste de recorte da imagem do card', () => {
  test('arrastar no editor salva o foco e o público aplica o recorte', async ({
    page,
  }) => {
    const owner = await createConfirmedUser('crop');
    await applySession(page, owner);

    await page.goto('/editor');
    const cardButton = page
      .getByRole('button', { name: /trocar foto do card/i })
      .first();
    await expect(cardButton).toBeVisible();
    const box = await cardButton.boundingBox();
    if (!box) throw new Error('card sem caixa para arrastar');
    const centerX = box.x + box.width / 2;
    const centerY = box.y + box.height / 2;
    await page.mouse.move(centerX, centerY);
    await page.mouse.down();
    await page.mouse.move(centerX - 60, centerY - 20, { steps: 10 });
    await page.mouse.up();

    await expect(page.getByText('Alterações pendentes')).toBeVisible();
    await page
      .getByRole('banner')
      .getByRole('button', { name: /^salvar$/i })
      .click();
    await expect(page.getByText(/^salvo$/i)).toBeVisible();

    const cardImage = page.locator('#pf-projects img').first();
    const position = await cardImage.evaluate((img) =>
      img.style.getPropertyValue('object-position'),
    );
    expect(position).not.toBe('');
    expect(position).not.toBe('50% 50%');

    // Persiste: a página pública aplica o mesmo recorte no card.
    await page.goto(`/p/${owner.username}`);
    const publicImage = page.locator('#pf-projects img').first();
    await expect(publicImage).toBeVisible();
    const publicPosition = await publicImage.evaluate((img) =>
      img.style.getPropertyValue('object-position'),
    );
    expect(publicPosition).toBe(position);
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

    await page.goto(`/p/${owner.username}`);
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
