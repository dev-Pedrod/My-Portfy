import { test, expect, type Locator, type Page } from '@playwright/test';

import { applySession, createConfirmedUser } from './helpers';

/**
 * Seletor de visibilidade do contador só com ícone, no composer
 * (criar e editar publicação). O botão fechado mostra só o ícone do
 * estado efetivo e a seta; a opção atual fica no nome acessível e
 * no tooltip. O painel aberto mantém os textos das três opções.
 * Duas jornadas: criar e publicar; editar a publicação criada.
 * Rodam nos projetos desktop e mobile.
 */

const OPTIONS = [
  { radio: /Mostrar neste post/, label: 'Mostrar neste post' },
  { radio: /Ocultar neste post/, label: 'Ocultar neste post' },
  { radio: /Seguir o padrão da conta/, label: 'Padrão da conta' },
];

const tipText = (label: string) => 'Contador de visualizações: ' + label;

async function openComposer(page: Page) {
  await page.goto('/feed');
  await page
    .getByRole('button', { name: /criar publicação/i })
    .first()
    .click();
  const composer = page.getByRole('dialog', { name: /criar publicação/i });
  await expect(composer).toBeVisible();
  return composer;
}

const chipOf = (dialog: Locator) =>
  dialog.getByRole('button', { name: /Contador de visualizações/ });

/** Só o tooltip (aria-hidden) tem texto; nenhum rótulo visível. */
async function expectIconOnly(chip: Locator, label: string) {
  await expect(chip).toHaveAccessibleName(tipText(label));
  expect((await chip.textContent())?.trim()).toBe(tipText(label));
  // Ícone do estado efetivo e seta.
  await expect(chip.locator('svg')).toHaveCount(2);
  for (const option of [
    'Padrão da conta',
    'Mostrar neste post',
    'Ocultar neste post',
  ]) {
    await expect(
      chip.locator('span:not([aria-hidden="true"])', { hasText: option }),
    ).toHaveCount(0);
  }
}

async function openPanel(page: Page, dialog: Locator) {
  await chipOf(dialog).click();
  const panel = page.getByRole('dialog', {
    name: 'Visibilidade das visualizações',
  });
  await expect(panel).toBeVisible();
  return panel;
}

async function choose(
  page: Page,
  dialog: Locator,
  option: (typeof OPTIONS)[number],
) {
  const panel = await openPanel(page, dialog);
  await panel.getByRole('radio', { name: option.radio }).click();
  await expect(panel).toBeHidden();
}

test.describe('seletor de visibilidade só com ícone no composer', () => {
  test('CHIP-01 CHIP-02 CHIP-03 CHIP-04 CHIP-05 CHIP-06 CHIP-07 CHIP-08 CHIP-09 criar publicação: seletor só com ícone em todas as opções, publicar e persistir @smoke', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000);
    const mobile = testInfo.project.name === 'mobile-chromium';
    await page.setViewportSize(
      mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    );
    const author = await createConfirmedUser('icone');
    await applySession(page, author);
    const composer = await openComposer(page);
    const chip = chipOf(composer);

    // CHIP-01, CHIP-06: só ícone e seta ao abrir.
    await expectIconOnly(chip, 'Padrão da conta');

    // CHIP-05: os demais controles continuam no modal.
    await expect(
      composer.getByRole('button', { name: 'Fechar' }),
    ).toBeVisible();
    await expect(
      composer.getByRole('textbox', { name: 'Título' }),
    ).toBeVisible();
    await expect(composer.getByText('0/50')).toBeVisible();
    await expect(
      composer.getByRole('textbox', { name: /conteúdo da publicação/i }),
    ).toBeVisible();
    await expect(
      composer.getByRole('button', { name: /^publicar$/i }),
    ).toBeVisible();
    await expect(composer.locator('img').first()).toBeVisible();
    await expect(composer.getByText('@' + author.username)).toBeVisible();

    // CHIP-07: nome acessível e tooltip com a opção atual.
    const tip = chip.locator('span[aria-hidden="true"]');
    await expect(tip).toHaveText(tipText('Padrão da conta'));
    await expect(tip).toBeHidden();
    // Hover existe onde há mouse; no toque, o nome acessível e o
    // painel aberto dizem a opção atual.
    if (!mobile) {
      await chip.hover();
      await expect(tip).toBeVisible();
      await page.mouse.move(0, 0);
      await expect(tip).toBeHidden();
    }
    // Foco por teclado (:focus-visible): sai do chip e volta com Shift+Tab.
    await chip.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await expect(chip).toBeFocused();
    await expect(tip).toBeVisible();

    // CHIP-04: o painel aberto mantém os textos das três opções.
    const panel = await openPanel(page, composer);
    await expect(panel.getByText('Seguir o padrão da conta')).toBeVisible();
    await expect(panel.getByText('Mostrar neste post')).toBeVisible();
    await expect(panel.getByText('Ocultar neste post')).toBeVisible();
    await panel.getByRole('button', { name: 'Fechar' }).click();
    await expect(panel).toBeHidden();

    // CHIP-02, CHIP-03: cada opção mantém só ícone e seta.
    for (const option of OPTIONS) {
      await choose(page, composer, option);
      await expectIconOnly(chip, option.label);
      await expect(tip).toHaveText(tipText(option.label));
    }

    // CHIP-08: encolhe para ícone e seta, com área de toque de 44px.
    const box = await chip.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(box!.width).toBeLessThan(120);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);

    // CHIP-09: escolher "Mostrar neste post" e publicar.
    await choose(page, composer, OPTIONS[0]);
    await expectIconOnly(chip, 'Mostrar neste post');
    const title = 'Post com seletor só ícone ' + author.username;
    await composer.getByRole('textbox', { name: 'Título' }).fill(title);
    await composer
      .getByRole('textbox', { name: /conteúdo da publicação/i })
      .fill('Conteúdo publicado com o contador liberado neste post.');
    const created = page.waitForResponse(
      (response) =>
        response.url().includes('/api/posts') &&
        response.request().method() === 'POST',
    );
    await composer.getByRole('button', { name: /^publicar$/i }).click();
    const postId = (await (await created).text()).trim();
    await expect(composer).toBeHidden({ timeout: 30_000 });
    await expect(
      page.locator('article').filter({ hasText: title }).first(),
    ).toBeVisible();

    // Round-trip: recarregar e reabrir na edição; a opção persistiu.
    await page.goto('/post/' + postId);
    await page.reload();
    await page
      .getByRole('button', { name: 'Editar publicação' })
      .first()
      .click();
    const editor = page.getByRole('dialog', { name: 'Editar publicação' });
    await expect(editor).toBeVisible();
    await expectIconOnly(chipOf(editor), 'Mostrar neste post');
  });

  test('CHIP-10 editar publicação: o mesmo seletor só com ícone reflete a opção atual @smoke', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const author = await createConfirmedUser('edicao');
    await applySession(page, author);
    const composer = await openComposer(page);
    const title = 'Post para editar ' + author.username;
    await composer.getByRole('textbox', { name: 'Título' }).fill(title);
    await composer
      .getByRole('textbox', { name: /conteúdo da publicação/i })
      .fill('Conteúdo do post que será editado.');
    const created = page.waitForResponse(
      (response) =>
        response.url().includes('/api/posts') &&
        response.request().method() === 'POST',
    );
    await composer.getByRole('button', { name: /^publicar$/i }).click();
    const postId = (await (await created).text()).trim();
    await expect(composer).toBeHidden({ timeout: 30_000 });

    await page.goto('/post/' + postId);
    await page
      .getByRole('button', { name: 'Editar publicação' })
      .first()
      .click();
    const editor = page.getByRole('dialog', { name: 'Editar publicação' });
    await expect(editor).toBeVisible();
    await expectIconOnly(chipOf(editor), 'Padrão da conta');
    await choose(page, editor, OPTIONS[1]);
    await expectIconOnly(chipOf(editor), 'Ocultar neste post');
    await choose(page, editor, OPTIONS[2]);
    await expectIconOnly(chipOf(editor), 'Padrão da conta');
  });
});
