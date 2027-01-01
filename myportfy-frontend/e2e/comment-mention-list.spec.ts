import { expect, test, type Locator, type Page } from '@playwright/test';

import {
  applySession,
  createConfirmedUser,
  addPhotoToPost,
  createPostViaApi,
  confirmEmail,
  registerViaApi,
  PASSWORD,
  type E2eUser,
} from './helpers';

/**
 * Lista de @ dos comentários (#1187): em portal no body, inteira e por
 * cima da publicação seguinte, abaixo do campo; abre acima só quando a
 * lista inteira não cabe abaixo e há mais espaço acima. Cobre
 * comentário, resposta e edição, no computador e no celular.
 */

async function listState(page: Page) {
  return page.evaluate(() => {
    const list = document.querySelector<HTMLElement>(
      '[role=listbox][aria-label="Sugestões"]',
    );
    if (!list) return null;
    const rect = list.getBoundingClientRect();
    const covered: string[] = [];
    for (const fx of [0.1, 0.5, 0.9]) {
      for (const fy of [0.08, 0.5, 0.92]) {
        const x = rect.left + rect.width * fx;
        const y = rect.top + rect.height * fy;
        if (y < 0 || y > window.innerHeight) {
          covered.push('fora da tela');
          continue;
        }
        const hit = document.elementFromPoint(x, y);
        if (!hit || !list.contains(hit)) covered.push(hit?.tagName ?? 'nada');
      }
    }
    const field = document.activeElement as HTMLElement | null;
    const fieldRect = field?.getBoundingClientRect();
    return {
      inBody: list.parentElement === document.body,
      side: list.getAttribute('data-side'),
      top: rect.top,
      bottom: rect.bottom,
      left: rect.left,
      right: rect.right,
      covered,
      fieldTop: fieldRect?.top ?? null,
      fieldBottom: fieldRect?.bottom ?? null,
      role: list.getAttribute('role'),
      label: list.getAttribute('aria-label'),
      selected: list.querySelectorAll('[role=option][aria-selected="true"]')
        .length,
    };
  });
}

async function openComments(page: Page, title: string) {
  const post = page.locator('article', { hasText: title }).first();
  await expect(post).toBeVisible({ timeout: 20_000 });
  await post.getByRole('button', { name: /comentários/i }).click();
  return post;
}

async function typeMention(field: Locator) {
  await field.click();
  await field.pressSequentially('@');
  await expect(
    field.page().getByRole('listbox', { name: 'Sugestões' }),
  ).toBeVisible();
  await field.page().waitForTimeout(400);
}

test.describe('#1187 lista de @ dos comentários', () => {
  test('CML-01 CML-09 CML-10 #1187 comentário, resposta e edição: a lista sai em portal e aparece inteira por cima da publicação seguinte @smoke', async ({
    page,
  }, testInfo) => {
    test.setTimeout(180_000);
    const mobile = testInfo.project.name === 'mobile-chromium';
    await page.setViewportSize(
      mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    );
    const author = await createConfirmedUser('cml');
    const stamp = author.username;
    // A publicação seguinte fica logo abaixo da que recebe o comentário.
    await createPostViaApi(author, {
      title: 'Seguinte ' + stamp,
      content: 'Publicação seguinte, que cobria a lista de sugestões.',
    });
    const target = await createPostViaApi(author, {
      title: 'Alvo ' + stamp,
      content: 'Publicação com comentários.',
    });
    await applySession(page, author);
    await page.goto('/feed');
    const post = await openComments(page, 'Alvo ' + stamp);

    // Comentário novo
    const comment = page
      .getByRole('textbox', { name: 'Novo comentário' })
      .first();
    await comment.scrollIntoViewIfNeeded();
    await typeMention(comment);
    let state = await listState(page);
    expect(state?.inBody).toBe(true);
    // Abaixo quando cabe; acima só quando não cabe abaixo (CML-12).
    if (state?.side === 'below') {
      expect(state.top).toBeGreaterThanOrEqual(state.fieldBottom! - 1);
    } else {
      expect(state!.bottom).toBeLessThanOrEqual(state!.fieldTop! + 1);
    }
    expect(state?.covered).toEqual([]);
    expect(state?.role).toBe('listbox');
    expect(state?.label).toBe('Sugestões');
    expect(state?.selected).toBe(1);
    await page.keyboard.press('Escape');

    // Comentário próprio, para responder e editar
    void target;
    await comment.fill('');
    await comment.click();
    await page.keyboard.type('Comentário próprio ' + stamp);
    await post.getByRole('button', { name: 'Comentar', exact: true }).click();
    await expect(post.getByText('Comentário próprio ' + stamp)).toBeVisible({
      timeout: 20_000,
    });

    // Resposta
    await post
      .getByRole('button', { name: 'Responder', exact: true })
      .first()
      .click();
    const reply = page
      .getByRole('textbox', { name: 'Responder comentário' })
      .first();
    await reply.scrollIntoViewIfNeeded();
    await typeMention(reply);
    state = await listState(page);
    expect(state?.inBody).toBe(true);
    expect(state?.covered).toEqual([]);
    await page.keyboard.press('Escape');
    const cancel = page.getByRole('button', { name: 'Cancelar resposta' });
    if (await cancel.count()) await cancel.first().click();

    // Edição
    await post
      .getByRole('button', { name: 'Editar comentário' })
      .first()
      .click();
    const edit = page
      .getByRole('textbox', { name: 'Editar comentário' })
      .first();
    await edit.scrollIntoViewIfNeeded();
    await edit.click();
    await page.keyboard.press('End');
    await page.keyboard.type(' @');
    await expect(
      page.getByRole('listbox', { name: 'Sugestões' }),
    ).toBeVisible();
    await page.waitForTimeout(400);
    state = await listState(page);
    expect(state?.inBody).toBe(true);
    expect(state?.covered).toEqual([]);
  });

  test('CML-04 CML-05 #1187 escolher a menção do comentário por clique, toque e teclado @smoke', async ({
    page,
  }, testInfo) => {
    test.setTimeout(180_000);
    const mobile = testInfo.project.name === 'mobile-chromium';
    await page.setViewportSize(
      mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    );
    const author = await createConfirmedUser('cmlpick');
    await createPostViaApi(author, {
      title: 'Escolha ' + author.username,
      content: 'Publicação para escolher menção.',
    });
    await applySession(page, author);
    await page.goto('/feed');
    await openComments(page, 'Escolha ' + author.username);
    const comment = page
      .getByRole('textbox', { name: 'Novo comentário' })
      .first();
    await comment.scrollIntoViewIfNeeded();

    // Teclado
    await typeMention(comment);
    await page.keyboard.press('ArrowDown');
    const list = page.getByRole('listbox', { name: 'Sugestões' });
    await expect(list.getByRole('option').nth(1)).toHaveAttribute(
      'aria-selected',
      'true',
    );
    const second = (
      await list.getByRole('option').nth(1).locator('strong').innerText()
    ).trim();
    await page.keyboard.press('Enter');
    await expect(list).toBeHidden();
    expect((await comment.innerText()).trim()).toBe(second);
    await expect(comment).toBeFocused();

    // Clique ou toque
    await comment.click();
    await page.keyboard.press('Control+A');
    await page.keyboard.press('Backspace');
    await typeMention(comment);
    const option = list.getByRole('option').first();
    const first = (await option.locator('strong').innerText()).trim();
    if (mobile) await option.tap();
    else await option.click();
    await expect(list).toBeHidden();
    expect((await comment.innerText()).trim()).toBe(first);
    await expect(comment).toBeFocused();

    // Esc fecha sem inserir
    await page.keyboard.type(' @');
    await expect(list).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(list).toBeHidden();
  });

  test('CML-02 CML-12 #1187 no post aberto no computador, o campo de comentário fica no rodapé e a lista abre acima, inteira @smoke', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000);
    test.skip(
      testInfo.project.name === 'mobile-chromium',
      'No celular o post aberto rola a página e o campo não fica no rodapé.',
    );
    await page.setViewportSize({ width: 1440, height: 900 });
    const author = await createConfirmedUser('cmlflip');
    // Com foto, abre o modal de duas colunas; sem foto, a coluna única (#1216).
    const id = await createPostViaApi(author, {
      title: 'Rodape ' + author.username,
      content: 'Publicação aberta com o campo de comentário no rodapé.',
    });
    await addPhotoToPost(author, id);
    await applySession(page, author);
    await page.goto('/post/' + id);
    const comment = page
      .getByRole('textbox', { name: 'Novo comentário' })
      .first();
    await expect(comment).toBeVisible({ timeout: 20_000 });
    await typeMention(comment);
    const state = await listState(page);
    expect(state?.inBody).toBe(true);
    expect(state?.side).toBe('above');
    expect(state!.bottom).toBeLessThanOrEqual(state!.fieldTop! + 1);
    expect(state?.covered).toEqual([]);
  });

  test('CML-13 #1215 a lista ocupa a caixa inteira do composer e mostra @ e nome longos sem corte nem rolagem horizontal @smoke', async ({
    page,
  }, testInfo) => {
    test.setTimeout(180_000);
    const mobile = testInfo.project.name === 'mobile-chromium';
    await page.setViewportSize(
      mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    );
    const author = await createConfirmedUser('cmlwide');
    // O caso do relato: @ longo (no teto de 16 caracteres do
    // cadastro) e nome de exibição longo.
    const suffix = Math.random().toString(36).slice(2, 7);
    const longUser: E2eUser = {
      username: `cecilia.x.${suffix}`,
      email: `cecilia.x.${suffix}@e2e.local`,
      fullName: 'Cecilia Fernanda Xavier de Oliveira',
      password: PASSWORD,
      cookieHeader: '',
    };
    await registerViaApi(longUser);
    await confirmEmail(longUser);
    await createPostViaApi(author, {
      title: 'Larga ' + author.username,
      content: 'Publicação para a lista de @ larga.',
    });
    await applySession(page, author);
    await page.goto('/feed');
    await openComments(page, 'Larga ' + author.username);
    const comment = page
      .getByRole('textbox', { name: 'Novo comentário' })
      .first();
    await comment.scrollIntoViewIfNeeded();
    await comment.click();
    await comment.pressSequentially('@cecilia', { delay: 60 });
    const list = page.getByRole('listbox', { name: 'Sugestões' });
    await expect(list).toBeVisible();
    const option = list
      .getByRole('option')
      .filter({ hasText: `@${longUser.username}` })
      .first();
    await expect(option).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(400);

    const state = await page.evaluate((expectedHandle) => {
      const listEl = document.querySelector<HTMLElement>(
        '[role=listbox][aria-label="Sugestões"]',
      )!;
      const field = document.activeElement as HTMLElement | null;
      const form = field?.closest('form');
      if (!form) return null;
      const listRect = listEl.getBoundingClientRect();
      const formRect = form.getBoundingClientRect();
      // Casa o @ exato desta execução: os projetos desktop e
      // mobile rodam em paralelo e criam usuárias irmãs.
      const target = [...listEl.querySelectorAll('[role=option]')].find(
        (item) => item.querySelector('strong')?.textContent === expectedHandle,
      )!;
      const strong = target.querySelector('strong')!;
      const span = target.querySelector('span')!;
      const optionRect = target.getBoundingClientRect();
      const strongRect = strong.getBoundingClientRect();
      const spanRect = span.getBoundingClientRect();
      return {
        listLeft: listRect.left,
        listWidth: listRect.width,
        formLeft: formRect.left,
        formWidth: formRect.width,
        listScrollWidth: listEl.scrollWidth,
        listClientWidth: listEl.clientWidth,
        optionScrollWidth: target.scrollWidth,
        optionClientWidth: target.clientWidth,
        strongText: strong.textContent,
        spanText: span.textContent,
        partsInside:
          strongRect.left >= optionRect.left - 1 &&
          strongRect.right <= optionRect.right + 1 &&
          spanRect.left >= optionRect.left - 1 &&
          spanRect.right <= optionRect.right + 1,
      };
    }, '@' + longUser.username);
    expect(state).not.toBeNull();
    // A lista segue a caixa inteira do composer (recuo de 4px de
    // cada lado), não a área de digitação entre os botões.
    expect(
      Math.abs(state!.listLeft - (state!.formLeft + 4)),
    ).toBeLessThanOrEqual(2);
    expect(
      Math.abs(state!.listWidth - (state!.formWidth - 8)),
    ).toBeLessThanOrEqual(2);
    // Sem rolagem horizontal na lista nem na opção.
    expect(state!.listScrollWidth).toBeLessThanOrEqual(
      state!.listClientWidth + 1,
    );
    expect(state!.optionScrollWidth).toBeLessThanOrEqual(
      state!.optionClientWidth + 1,
    );
    // @ e nome inteiros, dentro da opção.
    expect(state!.strongText).toBe('@' + longUser.username);
    expect(state!.spanText).toBe('Cecilia Fernanda Xavier de Oliveira');
    expect(state!.partsInside).toBe(true);
  });

  test('CML-06 #1187 a lista do comentário acompanha o campo quando a página rola @smoke', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000);
    const mobile = testInfo.project.name === 'mobile-chromium';
    await page.setViewportSize(
      mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    );
    const author = await createConfirmedUser('cmlscroll');
    await createPostViaApi(author, {
      title: 'Rolagem ' + author.username,
      content: 'Publicação para rolar com a lista aberta.',
    });
    await applySession(page, author);
    await page.goto('/feed');
    await openComments(page, 'Rolagem ' + author.username);
    const comment = page
      .getByRole('textbox', { name: 'Novo comentário' })
      .first();
    await comment.scrollIntoViewIfNeeded();
    await typeMention(comment);
    const before = await listState(page);
    await page.mouse.move(mobile ? 200 : 700, 400);
    await page.mouse.wheel(0, 120);
    await page.waitForTimeout(500);
    const after = await listState(page);
    expect(after).not.toBeNull();
    const fieldShift = after!.fieldBottom! - before!.fieldBottom!;
    expect(Math.abs(fieldShift)).toBeGreaterThan(20);
    const listShift =
      after!.side === 'below'
        ? after!.top - before!.top
        : after!.bottom - before!.bottom;
    expect(Math.abs(listShift - fieldShift)).toBeLessThan(2);
  });
});
