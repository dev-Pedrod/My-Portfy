import { test, expect, type Locator, type Page } from '@playwright/test';

import {
  API_URL,
  addPhotoToPost,
  applySession,
  createConfirmedUser,
  createPostViaApi,
  type E2eUser,
} from './helpers';

async function addComment(user: E2eUser, postId: string, content: string) {
  const response = await fetch(`${API_URL}/posts/${postId}/comments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: user.cookieHeader,
    },
    body: JSON.stringify({ content }),
  });
  if (!response.ok) {
    throw new Error(
      `comentário falhou: ${response.status} ${await response.text()}`,
    );
  }
}

// Espera o alvo ser o elemento atingível no centro dele antes de
// tocar (mesmo padrão da spec de rolagem na troca de página): com
// a lista virtualizada montando sob as barras, o centro do alvo
// pode estar coberto por outro elemento bem no instante do toque.
async function waitForHitTarget(target: Locator) {
  await expect
    .poll(
      async () => {
        const box = await target.boundingBox();
        if (!box) return false;
        return target.evaluate(
          (element, point) => {
            const hit = document.elementFromPoint(point.x, point.y);
            return !!hit && element.contains(hit);
          },
          { x: box.x + box.width / 2, y: box.y + box.height / 2 },
        );
      },
      { timeout: 20_000 },
    )
    .toBe(true);
}

/**
 * Escopo do post aberto. No PC é o diálogo do detalhe (#1109);
 * no celular (até 820px) o post aberto é uma PÁGINA (#1156):
 * não há papel de diálogo e quem contém o detalhe é a casca da
 * página — a div direta do body que abriga a barra "Publicação"
 * (o botão Voltar mora nela desde a primeira pintura). O fundo
 * sai de cena, então procurar dentro da casca é o equivalente
 * ao escopo do diálogo.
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

// Toca no centro do alvo com o mouse, sem o scrollIntoView do
// click() do Playwright: rolar a página antes do toque mudaria o
// estado das barras que a jornada está medindo (#758/#1156).
async function tapLocator(page: Page, target: Locator) {
  const box = await target.boundingBox();
  if (!box) {
    throw new Error('tapLocator: o alvo não tem caixa visível para tocar');
  }
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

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
test.describe('post aberto como página que rola (#1156)', () => {
  // Direção aprovada pelo João em 2026-12-30: no celular o post
  // aberto é uma PÁGINA — quem rola é a janela, igual ao feed. As
  // barras do app (navbar superior e menu inferior) abrem junto,
  // recolhem ao descer e voltam ao subir, pela mesma régua da
  // #758; a foto sobe junto com a página; a barra própria do post
  // ("Publicação", com o Voltar) cola no topo quando a navbar
  // recolhe. Sem papel de diálogo no celular: é página, não modal.
  async function openTargetPost(page: Page, targetTitle: string) {
    const card = page
      .locator('article')
      .filter({ hasText: targetTitle })
      .first();
    const titleText = card.getByText(targetTitle);
    const viewport = page.viewportSize();
    await expect
      .poll(
        async () => {
          const box = await titleText.boundingBox().catch(() => null);
          return Boolean(
            box && box.y >= 0 && box.y + box.height <= viewport!.height,
          );
        },
        { timeout: 20_000 },
      )
      .toBe(true);
    await waitForHitTarget(titleText);
    await tapLocator(page, titleText);
    await expect(page).toHaveURL(/\/post\//);
    await expect(page.getByRole('button', { name: 'Voltar' })).toBeVisible();
  }

  test('rolar a página do post aberto esconde as barras e subir traz de volta @smoke', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'mobile-chromium',
      'o post aberto como página é só do celular',
    );
    const author = await createConfirmedUser('postopagina');
    // Apoios para o feed rolar bem além dos 72px do recolhimento.
    for (let index = 1; index <= 3; index += 1) {
      await createPostViaApi(author, {
        title: `Post de apoio ${index} de ${author.username}`,
        content: 'Conteúdo de apoio da jornada do post aberto como página.',
      });
    }
    const targetTitle = `Post aberto da página de ${author.username}`;
    const targetId = await createPostViaApi(author, {
      title: targetTitle,
      content:
        'Post da jornada do post aberto como página: foto, texto ' +
        'e comentários para a página rolar longe, com as barras do ' +
        'aplicativo recolhendo e voltando como no feed.',
    });
    await addPhotoToPost(author, targetId);
    for (let index = 1; index <= 8; index += 1) {
      await addComment(
        author,
        targetId,
        `Comentário ${index} da jornada do post aberto como página, ` +
          'para a conversa passar da altura da tela.',
      );
    }
    await applySession(page, author);
    await page.goto('/feed');
    await expect(page.locator('article').first()).toBeVisible({
      timeout: 20_000,
    });

    const viewport = page.viewportSize();
    expect(viewport).not.toBeNull();
    // Com o fundo fora de cena, as barras visíveis são as da
    // página do post (as do feed estão no #root escondido).
    const banner = page.locator('header:visible').first();
    const bottomBar = page
      .locator('nav[aria-label="Navegação inferior"]:visible')
      .first();

    // Descer no feed esconde as duas barras (#758)...
    await page.evaluate(() => window.scrollTo(0, 900));
    await expect
      .poll(async () => {
        const bar = page
          .locator('nav[aria-label="Navegação inferior"]')
          .first();
        const box = await bar.boundingBox();
        return box ? box.y : Number.NaN;
      })
      .toBeGreaterThanOrEqual(viewport!.height - 1);

    // ...e subir um pouco, sem voltar ao topo, traz as duas de
    // volta com a janela ainda rolada: é deste estado (e desta
    // posição, 150) que o post abre e para o qual o feed volta.
    await page.evaluate(() => window.scrollTo(0, 150));
    await expect
      .poll(
        async () => Math.abs((await page.evaluate(() => window.scrollY)) - 150),
        { timeout: 20_000 },
      )
      .toBeLessThanOrEqual(2);

    await openTargetPost(page, targetTitle);

    // Página, não modal: nenhum diálogo "Publicação" no celular,
    // e as barras do app ABERTAS junto com o post.
    await expect(page.getByRole('dialog', { name: /publicação/i })).toHaveCount(
      0,
    );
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

    // A barra própria do post cola LOGO ABAIXO da navbar do app.
    const backButton = page.getByRole('button', { name: 'Voltar' });
    const bannerBox = await banner.boundingBox();
    const backBox = await backButton.boundingBox();
    expect(bannerBox).not.toBeNull();
    expect(backBox).not.toBeNull();
    expect(
      Math.abs(backBox!.y - (bannerBox!.y + bannerBox!.height)),
    ).toBeLessThanOrEqual(2);

    // Descer a PÁGINA do post: a janela é quem rola...
    await page.evaluate(() => window.scrollTo(0, 1200));
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(600);

    // ...as duas barras recolhem como no feed...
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

    // ...a barra do post assume o topo, com o Voltar visível...
    await expect
      .poll(async () => {
        const box = await backButton.boundingBox();
        return box ? box.y : Number.NaN;
      })
      .toBeLessThanOrEqual(1);

    // ...e a foto já saiu de cena, subindo com a página: a caixa
    // dela termina acima da barra do post. O article é o do
    // detalhe, dentro da casca da página: o do feed continua
    // montado atrás (fora de cena, sem caixa) e o `.first()` da
    // página casava com ele.
    const article = detailScope(page).locator('article').first();
    const photo = article.locator('img').first();
    const barNow = await backButton.boundingBox();
    await expect
      .poll(async () => {
        const box = await photo.boundingBox();
        return box ? box.y + box.height : Number.NaN;
      })
      .toBeLessThanOrEqual(barNow!.y + 1);

    // Subir traz as barras de volta, ainda com o post aberto.
    await page.evaluate(() => window.scrollTo(0, 300));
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

    // Fechar pelo Voltar devolve o feed NA POSIÇÃO de onde o post
    // abriu (150), com as barras no estado da rolagem do feed.
    await tapLocator(page, backButton);
    await expect(page).toHaveURL(/\/feed/);
    await expect
      .poll(
        async () => Math.abs((await page.evaluate(() => window.scrollY)) - 150),
        { timeout: 20_000 },
      )
      .toBeLessThanOrEqual(2);
  });

  test('bolinhas do carrossel não pintam por cima da barra do post aberto (#1156)', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'mobile-chromium',
      'a geometria das bolinhas é do post aberto no celular',
    );
    const author = await createConfirmedUser('postobolinhas');
    const targetId = await createPostViaApi(author, {
      title: `Post das bolinhas de ${author.username}`,
      content:
        'Post da jornada das bolinhas: galeria com duas fotos e ' +
        'comentários para rolar a página até a moldura passar por ' +
        'baixo da barra do post aberto.',
    });
    await addPhotoToPost(author, targetId, 'foto1.png');
    await addPhotoToPost(author, targetId, 'foto2.png');
    for (let index = 1; index <= 10; index += 1) {
      await addComment(
        author,
        targetId,
        `Comentário ${index} da jornada das bolinhas, para a ` +
          'página rolar bem além da foto.',
      );
    }
    await applySession(page, author);
    await page.goto(`/post/${targetId}`);
    await expect(page.getByRole('button', { name: 'Voltar' })).toBeVisible();

    const article = page.locator('article').first();
    const dots = article.getByRole('button', { name: /Foto \d/ }).locator('..');
    await expect(dots).toBeVisible();
    const frame = dots.locator('..');
    const frameBox = await frame.boundingBox();
    const dotsBox = await dots.boundingBox();
    expect(frameBox).not.toBeNull();
    expect(dotsBox).not.toBeNull();
    // Dentro da moldura: a caixa das bolinhas mora na caixa da foto.
    expect(dotsBox!.y).toBeGreaterThanOrEqual(frameBox!.y - 1);
    expect(dotsBox!.y + dotsBox!.height).toBeLessThanOrEqual(
      frameBox!.y + frameBox!.height + 1,
    );

    // Comportamento da #1159 segue valendo dentro da moldura: a
    // bolinha é clicável e troca a foto (a ativa muda).
    await article.getByRole('button', { name: 'Foto 2' }).click();
    await expect(
      article.getByRole('button', { name: 'Foto 2' }),
    ).toHaveAttribute('aria-current', 'true');

    // Rola a página até o centro das bolinhas coincidir com o
    // centro da barra do post: é o instante do print do João, em
    // que as bolinhas apareciam flutuando sobre o título.
    const backButton = page.getByRole('button', { name: 'Voltar' });
    const aligned = await page.evaluate(
      ({ dotsEl, backEl }) => {
        const bar = backEl.parentElement?.parentElement;
        if (!bar) return false;
        const dotsRect = dotsEl.getBoundingClientRect();
        const barRect = bar.getBoundingClientRect();
        const delta =
          dotsRect.y + dotsRect.height / 2 - (barRect.y + barRect.height / 2);
        window.scrollBy(0, delta);
        return true;
      },
      {
        dotsEl: await dots.elementHandle(),
        backEl: await backButton.elementHandle(),
      },
    );
    expect(aligned).toBe(true);

    // A colisão geométrica foi encenada de verdade (as caixas se
    // sobrepõem)...
    const dotsAfter = await dots.boundingBox();
    const barAfter = await backButton.evaluate((el) => {
      const bar = el.parentElement?.parentElement;
      if (!bar) return null;
      const r = bar.getBoundingClientRect();
      return { y: r.y, height: r.height };
    });
    expect(dotsAfter).not.toBeNull();
    expect(barAfter).not.toBeNull();
    expect(dotsAfter!.y).toBeLessThan(barAfter!.y + barAfter!.height);
    expect(dotsAfter!.y + dotsAfter!.height).toBeGreaterThan(barAfter!.y);

    // ...mas quem está POR CIMA no ponto central das bolinhas é a
    // barra, não a bolinha: a moldura isolada (#1156) passa por
    // baixo da barra fixa, sem vazar.
    const hitIsBar = await page.evaluate(
      ({ dotsEl, backEl }) => {
        const bar = backEl.parentElement?.parentElement;
        if (!bar) return false;
        const r = dotsEl.getBoundingClientRect();
        const hit = document.elementFromPoint(
          r.x + r.width / 2,
          r.y + r.height / 2,
        );
        return !!hit && bar.contains(hit) && !dotsEl.contains(hit);
      },
      {
        dotsEl: await dots.elementHandle(),
        backEl: await backButton.elementHandle(),
      },
    );
    expect(hitIsBar).toBe(true);
  });
});
