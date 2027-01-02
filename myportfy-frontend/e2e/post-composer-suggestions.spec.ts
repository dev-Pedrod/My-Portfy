import { expect, test, type Locator, type Page } from '@playwright/test';

import { applySession, createConfirmedUser, createPostViaApi } from './helpers';

/**
 * Sugestões de #categoria e @pessoa no composer (#1179): a lista abre
 * acima da marcação, inteira e sem corte pelo modal, na criação e na
 * edição; enquanto a busca de usuários roda, aparece o balão
 * "Carregando" acima da marcação. O comentário mantém a lista abaixo.
 * Roda nos projetos desktop e mobile.
 */

type Box = { top: number; bottom: number; left: number; right: number };

async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  return {
    top: box!.y,
    bottom: box!.y + box!.height,
    left: box!.x,
    right: box!.x + box!.width,
  };
}

type MarkerBox = Box & { editorLeft: number; editorRight: number };

/** Retângulo do último # ou @ digitado no conteúdo, e limites do editor. */
async function markerBox(dialog: Locator): Promise<MarkerBox> {
  const content = dialog.getByLabel(/conteúdo da publicação/i);
  return content.evaluate((root) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let found: { node: Text; offset: number } | null = null;
    let node = walker.nextNode() as Text | null;
    while (node) {
      const text = node.textContent ?? '';
      const index = Math.max(text.lastIndexOf('#'), text.lastIndexOf('@'));
      if (index >= 0) found = { node, offset: index };
      node = walker.nextNode() as Text | null;
    }
    if (!found) throw new Error('marcação # ou @ não encontrada');
    const range = document.createRange();
    range.setStart(found.node, found.offset);
    range.setEnd(found.node, found.offset + 1);
    const rect = range.getBoundingClientRect();
    const editor = root.parentElement!.getBoundingClientRect();
    return {
      top: rect.top,
      bottom: rect.bottom,
      left: rect.left,
      right: rect.right,
      editorLeft: editor.left,
      editorRight: editor.right,
    };
  });
}

function viewport0Right(page: Page) {
  return page.viewportSize()!.width;
}

async function expectAboveMarker(
  page: Page,
  dialog: Locator,
  floating: Locator,
) {
  await expect(floating).toBeVisible();
  const item = await boxOf(floating);
  const marker = await markerBox(dialog);
  const modal = await boxOf(dialog);
  const viewport = page.viewportSize()!;
  // Logo acima da linha da marcação: a base fica até 12px acima do topo do # ou @.
  expect(item.bottom).toBeLessThanOrEqual(marker.top + 1);
  expect(marker.top - item.bottom).toBeLessThanOrEqual(12);
  // Canto esquerdo alinhado ao caractere, ou deslocado só para caber na tela.
  const aligned = Math.abs(item.left - marker.left) <= 2;
  const pushedLeft =
    item.left < marker.left && item.right <= viewport0Right(page);
  expect(aligned || pushedLeft).toBe(true);
  // Inteiro dentro da viewport.
  expect(item.top).toBeGreaterThanOrEqual(0);
  expect(item.bottom).toBeLessThanOrEqual(viewport.height);
  expect(item.left).toBeGreaterThanOrEqual(0);
  expect(item.right).toBeLessThanOrEqual(viewport.width);
  // Fora do modal no DOM: o overflow do modal não pode cortá-lo.
  expect(
    await floating.evaluate(
      (element, modalLabel) =>
        element.closest('[role="dialog"][aria-label="' + modalLabel + '"]') ===
        null,
      (await dialog.getAttribute('aria-label')) ?? '',
    ),
  ).toBe(true);
  // Nenhum ancestral com overflow recorta a lista.
  const clippedBy = await floating.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    let parent = element.parentElement;
    while (parent && parent !== document.body) {
      const style = getComputedStyle(parent);
      if (/(auto|hidden|scroll|clip)/.test(style.overflowY + style.overflowX)) {
        const box = parent.getBoundingClientRect();
        if (
          rect.top < box.top - 0.5 ||
          rect.bottom > box.bottom + 0.5 ||
          rect.left < box.left - 0.5 ||
          rect.right > box.right + 0.5
        ) {
          return parent.tagName;
        }
      }
      parent = parent.parentElement;
    }
    return null;
  });
  expect(clippedBy).toBeNull();
  expect(modal.bottom).toBeGreaterThan(modal.top);
}

async function openComposer(page: Page, mobile: boolean) {
  await page.goto('/feed');
  await page
    .getByRole('button', {
      name: mobile ? 'Nova publicação' : /criar publicação/i,
    })
    .first()
    .click();
  const composer = page.getByRole('dialog', { name: /criar publicação/i });
  await expect(composer).toBeVisible();
  await expect(composer.getByLabel(/conteúdo da publicação/i)).toBeVisible();
  return composer;
}

async function checkSuggestions(page: Page, dialog: Locator, prefix: string) {
  const content = dialog.getByLabel(/conteúdo da publicação/i);
  const list = page.getByRole('listbox', { name: 'Sugestões' });
  const tip = page.getByRole('status').filter({ hasText: 'Carregando' });

  // SUG-01, SUG-03, SUG-04, SUG-12: categorias acima, sem balão.
  await content.click();
  await page.keyboard.type(prefix + 'Olá pessoal #');
  await expect(list).toBeVisible();
  await expect(list.getByRole('option').first()).toBeVisible();
  await expect(tip).toHaveCount(0);
  await expectAboveMarker(page, dialog, list);
  await expect(content).toHaveAttribute('aria-expanded', 'true');
  for (let i = 0; i < 'Olá pessoal #'.length; i += 1) {
    await page.keyboard.press('Backspace');
  }
  await expect(list).toBeHidden();
  // Segunda linha: a lista acompanha a linha do #.
  await page.keyboard.type('Primeira linha');
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.type('segunda linha #');
  await expect(list).toBeVisible();
  await expectAboveMarker(page, dialog, list);
  for (let i = 0; i < 'Primeira linhasegunda linha #'.length + 1; i += 1) {
    await page.keyboard.press('Backspace');
  }
  await expect(list).toBeHidden();

  // SUG-06: balão enquanto a busca de usuários está pendente.
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/users/suggestions**', async (route) => {
    await gate;
    await route.continue();
  });
  await page.keyboard.type('Oi @');
  await expect(tip).toBeVisible();
  await expectAboveMarker(page, dialog, tip);

  // SUG-02, SUG-07: a lista de usuários substitui o balão, acima.
  release();
  await expect(list).toBeVisible();
  await expect(tip).toHaveCount(0);
  await expect(list.getByRole('option').first()).toBeVisible();
  await expectAboveMarker(page, dialog, list);

  // SUG-09: escolher com o teclado insere a menção.
  await page.keyboard.press('Enter');
  await expect(list).toBeHidden();
  // Um chip só: a menção escolhida. O span vazio que sobrava ao lado dela
  // vinha de decorateCompletedTag reembrulhar o chip (#1186).
  await expect(content.locator('.tag-chip')).toHaveCount(1);
  await page.unroute('**/users/suggestions**');
}

test.describe('sugestões de # e @ acima da marcação no composer', () => {
  test('SUG-01 SUG-02 SUG-03 SUG-04 SUG-06 SUG-07 SUG-09 SUG-12 SUG-15 SUG-16 #1179 criar publicação: listas acima da marcação e balão Carregando @smoke', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000);
    const mobile = testInfo.project.name === 'mobile-chromium';
    await page.setViewportSize(
      mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    );
    const author = await createConfirmedUser('sugere');
    await applySession(page, author);
    const composer = await openComposer(page, mobile);
    await checkSuggestions(page, composer, '');
  });

  test('SUG-01 SUG-02 SUG-04 SUG-06 SUG-15 #1179 editar publicação: listas acima da marcação e balão Carregando @smoke', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000);
    const mobile = testInfo.project.name === 'mobile-chromium';
    await page.setViewportSize(
      mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    );
    const author = await createConfirmedUser('sugedit');
    const postId = await createPostViaApi(author, {
      title: 'Post para editar sugestões ' + author.username,
      content: 'Texto do post editado.',
    });
    await applySession(page, author);
    await page.goto('/feed');
    const edit = page
      .getByRole('button', { name: 'Editar publicação' })
      .first();
    if (!(await edit.isVisible().catch(() => false))) {
      await page.goto('/post/' + postId);
    }
    await page
      .getByRole('button', { name: 'Editar publicação' })
      .first()
      .click();
    const editor = page.getByRole('dialog', { name: 'Editar publicação' });
    await expect(editor).toBeVisible();
    await checkSuggestions(page, editor, ' ');
  });

  for (const mode of ['criar', 'editar'] as const) {
    test(`SUG-17 #1179 ${mode} publicação: marcação no início de uma linha nova fica logo acima dela @smoke`, async ({
      page,
    }, testInfo) => {
      test.setTimeout(120_000);
      const mobile = testInfo.project.name === 'mobile-chromium';
      await page.setViewportSize(
        mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      );
      const author = await createConfirmedUser('suglinha');
      let dialog: Locator;
      if (mode === 'criar') {
        await applySession(page, author);
        dialog = await openComposer(page, mobile);
      } else {
        const postId = await createPostViaApi(author, {
          title: 'Post para editar linha nova ' + author.username,
          content: 'Texto do post editado.',
        });
        await applySession(page, author);
        await page.goto('/feed');
        const edit = page
          .getByRole('button', { name: 'Editar publicação' })
          .first();
        if (!(await edit.isVisible().catch(() => false))) {
          await page.goto('/post/' + postId);
        }
        await page
          .getByRole('button', { name: 'Editar publicação' })
          .first()
          .click();
        dialog = page.getByRole('dialog', { name: 'Editar publicação' });
        await expect(dialog).toBeVisible();
      }
      const content = dialog.getByLabel(/conteúdo da publicação/i);
      const list = page.getByRole('listbox', { name: 'Sugestões' });
      const tip = page.getByRole('status').filter({ hasText: 'Carregando' });
      await content.click();
      if (mode === 'editar') await page.keyboard.press('Control+End');
      const prefix = mode === 'editar' ? ' ' : '';

      // Início da primeira linha.
      await page.keyboard.type(prefix + '#');
      await expect(list).toBeVisible();
      await expectAboveMarker(page, dialog, list);
      await page.keyboard.press('Backspace');
      await expect(list).toBeHidden();

      // Início da segunda linha, depois de Enter e de Shift+Enter. O espaço
      // no fim da primeira linha faz a marcação no início da linha nova
      // abrir a lista.
      for (const breakKey of ['Enter', 'Shift+Enter']) {
        await page.keyboard.type(prefix + 'Olá pessoal, quero indicar ');
        await page.keyboard.press(breakKey);
        await page.keyboard.type('#');
        await expect(list).toBeVisible();
        await expectAboveMarker(page, dialog, list);
        await page.keyboard.press('Control+A');
        await page.keyboard.press('Backspace');
        await expect(content).toHaveText('');

        await page.keyboard.type(prefix + 'Olá pessoal, quero indicar ');
        await page.keyboard.press(breakKey);
        let release: () => void = () => {};
        const gate = new Promise<void>((resolve) => {
          release = resolve;
        });
        await page.route('**/users/suggestions**', async (route) => {
          await gate;
          await route.continue();
        });
        await page.keyboard.type('@');
        await expect(tip).toBeVisible();
        await expectAboveMarker(page, dialog, tip);
        release();
        await expect(list).toBeVisible();
        await expectAboveMarker(page, dialog, list);
        await page.unroute('**/users/suggestions**');
        await page.keyboard.press('Control+A');
        await page.keyboard.press('Backspace');
      }
    });
  }

  test('SUG-13 #1179 comentário: a lista de usuários continua abaixo do campo @smoke', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000);
    const mobile = testInfo.project.name === 'mobile-chromium';
    await page.setViewportSize(
      mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    );
    const author = await createConfirmedUser('sugcom');
    await createPostViaApi(author, {
      title: 'Post com comentário ' + author.username,
      content: 'Texto do post com comentário.',
    });
    await applySession(page, author);
    await page.goto('/feed');
    await page
      .getByRole('button', { name: /comentários/i })
      .first()
      .click();
    const field = page.getByRole('textbox', { name: 'Novo comentário' });
    await expect(field).toBeVisible();
    await field.click();
    await page.keyboard.type('@');
    const list = page.getByRole('listbox', { name: 'Sugestões' });
    await expect(list).toBeVisible();
    await expect(
      page.getByRole('status').filter({ hasText: 'Carregando' }),
    ).toHaveCount(0);
    const listBox = await boxOf(list);
    const fieldBox = await boxOf(field);
    expect(listBox.top).toBeGreaterThanOrEqual(fieldBox.bottom - 1);
    // Desde a #1187 a lista do comentário vai em portal para o body,
    // e continua abaixo do campo.
    expect(
      await list.evaluate((element) => element.parentElement === document.body),
    ).toBe(true);
  });
});

/** HTML do conteúdo, para conferir quebras e chips. */
async function contentHtml(dialog: Locator) {
  return dialog
    .getByLabel(/conteúdo da publicação/i)
    .evaluate((root) => root.innerHTML);
}

async function openEditor(
  page: Page,
  mobile: boolean,
  mode: 'criar' | 'editar',
) {
  const author = await createConfirmedUser('quebra' + mode);
  if (mode === 'criar') {
    await applySession(page, author);
    return openComposer(page, mobile);
  }
  const postId = await createPostViaApi(author, {
    title: 'Post para editar quebra ' + author.username,
    content: 'Texto do post editado.',
  });
  await applySession(page, author);
  await page.goto('/feed');
  const edit = page.getByRole('button', { name: 'Editar publicação' }).first();
  if (!(await edit.isVisible().catch(() => false))) {
    await page.goto('/post/' + postId);
  }
  await page.getByRole('button', { name: 'Editar publicação' }).first().click();
  const editor = page.getByRole('dialog', { name: 'Editar publicação' });
  await expect(editor).toBeVisible();
  return editor;
}

test.describe('quebra de linha nas sugestões de # e @ (#1186)', () => {
  for (const mode of ['criar', 'editar'] as const) {
    test(`BRK-01 BRK-02 BRK-03 BRK-04 BRK-05 BRK-08 BRK-13 #1186 ${mode} publicação: linha nova sem espaço antes abre a lista e escolher mantém a quebra @smoke`, async ({
      page,
    }, testInfo) => {
      test.setTimeout(120_000);
      const mobile = testInfo.project.name === 'mobile-chromium';
      await page.setViewportSize(
        mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      );
      const dialog = await openEditor(page, mobile, mode);
      const content = dialog.getByLabel(/conteúdo da publicação/i);
      const list = page.getByRole('listbox', { name: 'Sugestões' });
      await content.click();
      if (mode === 'editar') await page.keyboard.press('Control+End');

      for (const brk of ['Enter', 'Shift+Enter']) {
        // BRK-05: linha anterior sem espaço no fim.
        await page.keyboard.type('Linha sem espaço');
        await page.keyboard.press(brk);
        await page.keyboard.type('#');
        await expect(list).toBeVisible();
        // BRK-01, BRK-02, BRK-03: escolher mantém a quebra e o chip na linha nova.
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
        await expect(list).toBeHidden();
        await page.keyboard.type('fim');
        const html = await contentHtml(dialog);
        const chipLine = html.slice(html.indexOf('Linha sem espaço'));
        expect(chipLine).toMatch(/Linha sem espaço(<br>|<div>|<\/p><p>)/);
        const chip = content.locator('.tag-chip').last();
        await expect(chip).toHaveText(/^#/);
        const chipBox = await boxOf(chip);
        const textBox = await content.evaluate((root) => {
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          let node = walker.nextNode() as Text | null;
          while (node) {
            if ((node.textContent ?? '').includes('Linha sem espaço')) {
              const range = document.createRange();
              range.selectNodeContents(node);
              const rect = range.getBoundingClientRect();
              return { top: rect.top, bottom: rect.bottom };
            }
            node = walker.nextNode() as Text | null;
          }
          throw new Error('linha anterior não encontrada');
        });
        expect(chipBox.top).toBeGreaterThanOrEqual(textBox.bottom - 2);
        // BRK-14: só as letras verdes, sem fundo.
        expect(
          await chip.evaluate(
            (element) => getComputedStyle(element).backgroundColor,
          ),
        ).toBe('rgba(0, 0, 0, 0)');
        // BRK-15: o espaço depois do chip continua lá.
        expect(
          await chip.evaluate((element) => {
            let text = '';
            for (
              let node = element.nextSibling;
              node && node.nodeType === Node.TEXT_NODE;
              node = node.nextSibling
            ) {
              text += node.textContent ?? '';
            }
            return text;
          }),
        ).toMatch(/^\u00a0fim|^ fim/);
        await page.keyboard.press('Control+A');
        await page.keyboard.press('Backspace');
      }

      // BRK-05 com @: a lista de usuários abre no início da linha nova.
      await page.keyboard.type('Linha sem espaço');
      await page.keyboard.press('Enter');
      await page.keyboard.type('@');
      await expect(list).toBeVisible();
    });
  }

  test('BRK-10 BRK-11 BRK-13 #1186 com a lista aberta, Enter escolhe a opção e Shift+Enter quebra a linha @smoke', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000);
    const mobile = testInfo.project.name === 'mobile-chromium';
    await page.setViewportSize(
      mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    );
    const author = await createConfirmedUser('teclas');
    await applySession(page, author);
    const dialog = await openComposer(page, mobile);
    const content = dialog.getByLabel(/conteúdo da publicação/i);
    const list = page.getByRole('listbox', { name: 'Sugestões' });
    await content.click();
    await page.keyboard.type('Olá pessoal #');
    await expect(list).toBeVisible();
    await page.keyboard.press('Shift+Enter');
    await expect(list).toBeHidden();
    await page.keyboard.type('segunda linha');
    await expect(content.locator('.tag-chip')).toHaveCount(0);
    const html = await contentHtml(dialog);
    expect(html).toMatch(/Olá pessoal #<br>/);
    expect(await content.innerText()).toMatch(/segunda linha/);

    await page.keyboard.press('Control+A');
    await page.keyboard.press('Backspace');
    await page.keyboard.type('Olá pessoal #');
    await expect(list).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(list).toBeHidden();
    await expect(content.locator('.tag-chip').first()).toBeVisible();
  });

  test('BRK-11 BRK-13 #1186 comentário: com a lista aberta, Shift+Enter quebra a linha @smoke', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000);
    const mobile = testInfo.project.name === 'mobile-chromium';
    await page.setViewportSize(
      mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    );
    const author = await createConfirmedUser('quebracom');
    await createPostViaApi(author, {
      title: 'Post com comentário ' + author.username,
      content: 'Texto do post com comentário.',
    });
    await applySession(page, author);
    await page.goto('/feed');
    await page
      .getByRole('button', { name: /comentários/i })
      .first()
      .click();
    const field = page.getByRole('textbox', { name: 'Novo comentário' });
    await expect(field).toBeVisible();
    await field.click();
    await page.keyboard.type('@');
    const list = page.getByRole('listbox', { name: 'Sugestões' });
    await expect(list).toBeVisible();
    await page.keyboard.press('Shift+Enter');
    await expect(list).toBeHidden();
    await page.keyboard.type('segunda linha');
    expect(await field.innerHTML()).toMatch(/@(\n|<br>|<\/div><div>)/);
    expect(await field.innerText()).toMatch(/segunda linha/);
  });
});
