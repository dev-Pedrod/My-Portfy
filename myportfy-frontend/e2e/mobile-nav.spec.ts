import { test, expect } from '@playwright/test';

import { applySession, createConfirmedUser, createPostViaApi } from './helpers';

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
    await expect(bar.getByText('Notificações')).toBeVisible();
    await expect(bar.getByRole('link', { name: /perfil/i })).toBeVisible();

    // O criar da barra abre o composer; com o diálogo aberto, a barra some.
    await bar.getByRole('button', { name: /nova publicação/i }).click();
    await expect(
      page.getByRole('dialog', { name: /criar publicação/i }),
    ).toBeVisible();
    await expect(bar).toBeHidden();
  });

  test('painel de notificações sobe da barra inferior e fecha tocando fora @smoke', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'mobile-chromium',
      'a folha de notificações é só do celular',
    );
    const user = await createConfirmedUser('avisosmovel');
    await applySession(page, user);
    await page.goto('/feed');

    const bar = page.getByRole('navigation', { name: /navegação inferior/i });
    const panel = page.getByRole('menu', { name: /notificações/i });
    const bell = bar.getByRole('button', { name: /notificações/i });

    await bell.click();
    await expect(panel).toBeVisible();

    // Folha ancorada embaixo: a caixa do painel fica na metade
    // inferior da tela, acima da barra — não colada no topo.
    const box = await panel.boundingBox();
    const viewport = page.viewportSize();
    expect(box).not.toBeNull();
    expect(viewport).not.toBeNull();
    expect(box!.y).toBeGreaterThan(viewport!.height / 2);

    // Tocar fora fecha: a aba Geral já está ativa, então o clique
    // nela só serve de toque fora do painel, sem mudar a tela.
    await page.getByRole('button', { name: 'Geral' }).click();
    await expect(panel).toBeHidden();

    // Reabre pelo sino e fecha tocando no rótulo do item: o clique
    // repassado ao sino alterna uma vez só, sem fechar-e-reabrir.
    await bell.click();
    await expect(panel).toBeVisible();
    await bar.getByText('Notificações').click();
    await expect(panel).toBeHidden();
  });

  // Regressão da #325 (auditoria #734): alvos de toque da barra
  // inferior com pelo menos 44px de altura no celular.
  test('controles da barra inferior têm altura de toque mínima', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'mobile-chromium',
      'a barra inferior é só do celular',
    );
    const author = await createConfirmedUser('toquemovel');
    await applySession(page, author);
    await page.goto('/feed');

    const bar = page.getByRole('navigation', { name: /navegação inferior/i });
    await expect(bar).toBeVisible();
    const controls = bar.locator('a, button');
    const count = await controls.count();
    expect(count).toBeGreaterThanOrEqual(5);
    for (let i = 0; i < count; i++) {
      const box = await controls.nth(i).boundingBox();
      expect(box).not.toBeNull();
      expect(Math.round(box!.height)).toBeGreaterThanOrEqual(44);
    }
  });
});

test.describe('topo do celular (#543)', () => {
  test('marca vira o "M", a busca fica aberta e a lupa-botão envia @smoke', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'mobile-chromium',
      'o topo com "M" e busca aberta é só do celular',
    );
    const user = await createConfirmedUser('topobusca');
    await applySession(page, user);
    await page.goto('/feed');

    // A logo completa some e o "M" aparece.
    await expect(page.locator('img.brand-full')).toBeHidden();
    await expect(page.locator('img.brand-mark')).toBeVisible();

    // A busca já nasce aberta (#543); no redesenho (#1160) a
    // lupa virou botão na ponta direita do campo e clicar nela
    // envia a busca como o Enter.
    const search = page.getByRole('searchbox', {
      name: /buscar usuários, postagens e portfólios/i,
    });
    await expect(search).toBeVisible();
    await search.fill('topobusca');
    await page
      .getByRole('banner')
      .getByRole('button', { name: 'Buscar' })
      .click();
    await expect(page).toHaveURL(/\/busca\?q=topobusca/);
  });
});

test.describe('feed do celular sem o bloco do perfil (#974)', () => {
  test('feed abre nas abas e no composer, sem o cartão do perfil @smoke', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'mobile-chromium',
      'o feed sem o bloco do perfil é o do celular',
    );
    const user = await createConfirmedUser('semperfil');
    await applySession(page, user);
    await page.goto('/feed');

    // O bloco do perfil nem existe na página: nem o cartão de
    // quem está logado, nem os atalhos que só ele tinha.
    await expect(page.locator('aside[aria-label="Seu perfil"]')).toHaveCount(0);
    await expect(
      page.getByRole('link', { name: 'Editar portfólio' }),
    ).toHaveCount(0);

    // O topo do feed são as abas de escopo e o composer.
    const scopeGroup = page.getByRole('group', { name: 'Escopo do feed' });
    await expect(scopeGroup).toBeVisible();
    await expect(
      page.getByRole('button', { name: /criar publicação/i }).first(),
    ).toBeVisible();
  });

  test('Salvos abre pelo menu hambúrguer @smoke', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'mobile-chromium',
      'o caminho dos Salvos no celular é o menu',
    );
    const user = await createConfirmedUser('salvosmenu');
    await applySession(page, user);
    await page.goto('/feed');

    await page.getByRole('button', { name: 'Abrir menu' }).click();
    const drawer = page.getByRole('dialog', { name: 'Menu' });
    await expect(drawer).toBeVisible();
    await drawer.getByRole('link', { name: 'Salvos' }).click();

    await expect(page).toHaveURL(/\/salvos$/);
    await expect(page.getByRole('heading', { name: 'Salvos' })).toBeVisible();
  });

  test('no desktop, o cartão do perfil segue no feed @smoke', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop-chromium',
      'o cartão lateral é só do desktop',
    );
    const user = await createConfirmedUser('perfildesk');
    await applySession(page, user);
    await page.goto('/feed');

    const card = page.locator('aside[aria-label="Seu perfil"]');
    await expect(card).toBeVisible();
    for (const label of [
      'Meu portfólio',
      'Editar portfólio',
      'Salvos',
      'Perfil',
      'Configurações',
    ]) {
      await expect(
        card.getByRole('link', { name: label, exact: true }),
      ).toBeVisible();
    }
  });
});

test.describe('filtros do feed no celular (#557)', () => {
  test('filtros numa linha só e ordenação em menu compacto @smoke', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'mobile-chromium',
      'os filtros compactos são só do celular',
    );
    const user = await createConfirmedUser('filtromovel');
    await applySession(page, user);
    await page.goto('/feed');

    const scopeGroup = page.getByRole('group', { name: 'Escopo do feed' });
    const trigger = page.getByRole('button', {
      name: 'Ordenação: Mais recentes',
    });
    await expect(scopeGroup).toBeVisible();
    await expect(trigger).toBeVisible();

    // Uma linha só: escopo e seletor alinhados na mesma altura e a
    // faixa do escopo com a altura compacta (3.6rem), sem quebra em
    // duas linhas como antes.
    const scopeBox = await scopeGroup.boundingBox();
    const triggerBox = await trigger.boundingBox();
    expect(scopeBox).not.toBeNull();
    expect(triggerBox).not.toBeNull();
    const scopeCenter = scopeBox!.y + scopeBox!.height / 2;
    const triggerCenter = triggerBox!.y + triggerBox!.height / 2;
    expect(Math.abs(scopeCenter - triggerCenter)).toBeLessThan(4);
    expect(scopeBox!.height).toBeLessThanOrEqual(40);

    // As abas de ordenação do desktop não aparecem no celular.
    await expect(
      page.getByRole('group', { name: 'Ordenação do feed' }),
    ).toBeHidden();

    // O gatilho abre o menu com as duas opções e a ativa marcada.
    await trigger.click();
    const menu = page.getByRole('menu', { name: 'Ordenação do feed' });
    await expect(menu).toBeVisible();
    await expect(
      menu.getByRole('menuitemradio', { name: 'Mais recentes' }),
    ).toHaveAttribute('aria-checked', 'true');
    await expect(
      menu.getByRole('menuitemradio', { name: 'Relevância' }),
    ).toHaveAttribute('aria-checked', 'false');

    // Escolher Relevância troca a ordenação (vai para a URL) e
    // fecha o menu; o gatilho passa a mostrar a nova ordenação.
    await menu.getByRole('menuitemradio', { name: 'Relevância' }).click();
    await expect(page).toHaveURL(/sort=relevant/);
    await expect(menu).toBeHidden();
    const activeTrigger = page.getByRole('button', {
      name: 'Ordenação: Relevância',
    });
    await expect(activeTrigger).toBeVisible();

    // Reabre e toca fora (na aba Geral, já ativa): o menu fecha.
    await activeTrigger.click();
    await expect(menu).toBeVisible();
    await page.getByRole('button', { name: 'Geral', exact: true }).click();
    await expect(menu).toBeHidden();
  });
});

test.describe('campos no celular sem zoom automático (#692)', () => {
  test('todo campo editável tem fonte de pelo menos 16px no toque', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'mobile-chromium',
      'o zoom automático ao focar campo é comportamento do iOS',
    );
    const author = await createConfirmedUser('semzoom');
    await applySession(page, author);
    await page.goto('/feed');

    const feedSizes = await page.evaluate(() =>
      [...document.querySelectorAll('input, textarea, select')].map((field) =>
        Number.parseFloat(getComputedStyle(field).fontSize),
      ),
    );
    expect(feedSizes.length).toBeGreaterThan(0);
    expect(feedSizes.every((size) => size >= 16)).toBe(true);

    // O composer concentra os campos mais usados (título e conteúdo).
    await page
      .getByRole('button', { name: /criar publicação/i })
      .first()
      .click();
    const dialog = page.getByRole('dialog', { name: /criar publicação/i });
    await expect(dialog).toBeVisible();
    const dialogSizes = await dialog.evaluate((root) =>
      [...root.querySelectorAll('input, textarea, select')].map((field) =>
        Number.parseFloat(getComputedStyle(field).fontSize),
      ),
    );
    expect(dialogSizes.length).toBeGreaterThan(0);
    expect(dialogSizes.every((size) => size >= 16)).toBe(true);
  });
});

test.describe('barras que deslizam com a rolagem (#758)', () => {
  test('descer esconde as duas barras, parado não volta, subir traz de volta @smoke', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'mobile-chromium',
      'o recolhimento das barras é só do celular',
    );
    const author = await createConfirmedUser('rolagem');
    // Feed longo o bastante para rolar bem além dos 72px do recolhimento.
    for (let index = 1; index <= 6; index += 1) {
      await createPostViaApi(author, {
        title: `Post da rolagem ${index} de ${author.username}`,
        content:
          'Conteúdo para encher o feed da jornada de rolagem das barras do celular.',
      });
    }
    await applySession(page, author);
    await page.goto('/feed');
    await expect(page.locator('article').first()).toBeVisible({
      timeout: 20_000,
    });

    const banner = page.getByRole('banner');
    const bottomBar = page.getByRole('navigation', {
      name: /navegação inferior/i,
    });
    const viewport = page.viewportSize();
    expect(viewport).not.toBeNull();

    const bannerBox = await banner.boundingBox();
    const barBox = await bottomBar.boundingBox();
    expect(bannerBox).not.toBeNull();
    expect(barBox).not.toBeNull();
    expect(bannerBox!.y).toBeGreaterThanOrEqual(0);
    expect(barBox!.y + barBox!.height).toBeLessThanOrEqual(
      viewport!.height + 1,
    );

    // Descer bem além dos 72px: as duas barras saem por completo.
    await page.evaluate(() => window.scrollTo(0, 900));
    await expect
      .poll(async () => {
        const box = await banner.boundingBox();
        return box ? box.y + box.height : Number.NaN;
      })
      .toBeLessThanOrEqual(1);
    await expect
      .poll(async () => {
        const box = await bottomBar.boundingBox();
        return box ? box.y : Number.NaN;
      })
      .toBeGreaterThanOrEqual(viewport!.height - 1);

    // Parado, nada volta: o retorno é só pela rolagem para cima.
    await page.waitForTimeout(1_600);
    const stillBanner = await banner.boundingBox();
    expect(stillBanner).not.toBeNull();
    expect(stillBanner!.y + stillBanner!.height).toBeLessThanOrEqual(1);

    // Subir até o topo traz as duas de volta.
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect
      .poll(async () => {
        const box = await banner.boundingBox();
        return box ? box.y : Number.NaN;
      })
      .toBeGreaterThanOrEqual(0);
    await expect
      .poll(async () => {
        const box = await bottomBar.boundingBox();
        return box ? box.y + box.height : Number.NaN;
      })
      .toBeLessThanOrEqual(viewport!.height + 1);
  });

  // Regressão da #1049: a caixa da barra some, mas o botão de criar é
  // elevado (-1,6rem) e o badge do sino vaza acima da borda — com a
  // translação de 100% puro, os dois continuavam visíveis no pé da
  // tela. A medida honesta é a caixa do botão, não a da barra.
  test('a bola de nova publicação sai da tela junto com a barra (#1049) @smoke', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'mobile-chromium',
      'o recolhimento das barras é só do celular',
    );
    const author = await createConfirmedUser('bola');
    for (let index = 1; index <= 6; index += 1) {
      await createPostViaApi(author, {
        title: `Post da bola ${index} de ${author.username}`,
        content:
          'Conteúdo para encher o feed da jornada da bola que vazava da barra inferior.',
      });
    }
    await applySession(page, author);
    await page.goto('/feed');
    await expect(page.locator('article').first()).toBeVisible({
      timeout: 20_000,
    });

    const viewport = page.viewportSize();
    expect(viewport).not.toBeNull();
    const createButton = page.getByRole('button', {
      name: 'Nova publicação',
    });
    await expect(createButton).toBeVisible();
    const docked = await createButton.boundingBox();
    expect(docked).not.toBeNull();
    expect(docked!.y).toBeLessThan(viewport!.height);

    await page.evaluate(() => window.scrollTo(0, 900));
    await expect
      .poll(async () => {
        const box = await createButton.boundingBox();
        return box ? box.y : Number.NaN;
      })
      .toBeGreaterThanOrEqual(viewport!.height - 1);
  });
});
