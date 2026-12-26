import { test, expect, type Page } from '@playwright/test';

import { applySession, createConfirmedUser, createPostViaApi } from './helpers';

// Regressão da #841: trocar de página herdava a rolagem da página
// anterior (a página nova abria no meio, com o cabeçalho cortado).
// O modal da publicação não é troca de página: fechar devolve o
// feed na posição em que estava.
test.describe('rolagem na troca de página (#841)', () => {
  // Autor com posts bastantes para o feed e o perfil dele passarem
  // bem de uma viewport: sem altura na página nova, a rolagem
  // herdada nem apareceria. São 16 para passar da primeira página
  // do feed: a segunda página é o que o scroll infinito carrega
  // quando a pré-condição precisa de mais altura (ver
  // scrollFeedDownTo).
  async function authorWithFullFeed(label: string) {
    const author = await createConfirmedUser(label);
    for (let index = 1; index <= 16; index += 1) {
      await createPostViaApi(author, {
        title: `Post da troca de página ${index} de ${author.username}`,
        content:
          'Conteúdo para encher a página da jornada de rolagem na troca de página.',
      });
    }
    return author;
  }

  // Rola o feed até a posição alvo garantindo altura rolável
  // antes: vai ao fim da página para o scroll infinito montar a
  // página seguinte e repete enquanto a altura crescer, até a
  // rolagem máxima passar do alvo. No CI o conteúdo semeado é
  // curto (texto de uma linha, imagem stub) e a primeira página
  // pode não passar de uma viewport — mirar num scrollY fixo sem
  // garantir altura quebra a pré-condição antes de o teste
  // exercitar a troca de página. Se o feed acabar, vale a maior
  // rolagem que a página realmente oferece. Devolve a rolagem
  // atingida.
  async function scrollFeedDownTo(page: Page, target: number) {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const { maxScroll, height } = await page.evaluate(() => {
        const max = Math.max(
          0,
          document.documentElement.scrollHeight - window.innerHeight,
        );
        window.scrollTo(0, max);
        return {
          maxScroll: max,
          height: document.documentElement.scrollHeight,
        };
      });
      if (maxScroll >= target) break;
      const grew = await expect
        .poll(
          () => page.evaluate(() => document.documentElement.scrollHeight),
          { timeout: 5_000 },
        )
        .toBeGreaterThan(height)
        .then(
          () => true,
          () => false,
        );
      if (!grew) break;
    }
    const expected = await page.evaluate((wanted) => {
      const max = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      window.scrollTo(0, Math.min(wanted, max));
      return Math.min(wanted, max);
    }, target);
    // A rolagem da página é suave (scroll-behavior: smooth):
    // espera a animação assentar na posição pedida antes de
    // devolver a posição — o teste do celular calcula a subida
    // a partir dela. A posição esperada é a do momento do
    // scrollTo: página que cresce depois não muda o alvo.
    await expect
      .poll(async () => {
        const y = await page.evaluate(() => window.scrollY);
        return expected > 0 && y >= expected - 1;
      })
      .toBe(true);
    return page.evaluate(() => window.scrollY);
  }

  test('no celular, trocar de página pelo menu inferior abre no topo @smoke', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'mobile-chromium',
      'o menu inferior é só do celular',
    );
    const author = await authorWithFullFeed('menutopo');
    await applySession(page, author);
    await page.goto('/feed');
    await expect(page.locator('article').first()).toBeVisible({
      timeout: 20_000,
    });

    // Esquenta a rota do perfil (chunk e dados em cache) com uma
    // ida e volta sem rolagem: sem isso, a transição pinta o
    // esqueleto curto da página e o navegador corta a rolagem
    // herdada ao trocar o conteúdo — o defeito some da prova sem
    // ter sido corrigido.
    const bar = page.getByRole('navigation', { name: /navegação inferior/i });
    await bar.getByRole('link', { name: /perfil/i }).click();
    await expect(
      page.getByRole('heading', { name: author.fullName }),
    ).toBeVisible({ timeout: 20_000 });
    await bar.getByRole('link', { name: /comunidade/i }).click();
    await expect(page.locator('article').first()).toBeVisible({
      timeout: 20_000,
    });
    // A volta ao feed também é troca de página: espera o reset
    // dela assentar (ele roda no frame seguinte) antes de rolar,
    // senão a rolagem da prova briga com o reset do aquecimento.
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

    const scrolled = await scrollFeedDownTo(page, 900);

    // As barras deslizam com a rolagem (#758): subir um pouco traz
    // o menu inferior de volta, ainda longe do topo — é daqui que
    // a troca de página acontece no uso real.
    await page.evaluate(
      (y) => window.scrollTo(0, y),
      scrolled > 500 ? scrolled - 400 : Math.floor(scrolled / 2),
    );
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(0);
    const profileLink = bar.getByRole('link', { name: /perfil/i });
    await expect
      .poll(async () => {
        const box = await profileLink.boundingBox();
        const viewport = page.viewportSize();
        return Boolean(
          box && viewport && box.y + box.height <= viewport.height + 1,
        );
      })
      .toBe(true);

    await profileLink.click();
    await expect(page).toHaveURL(new RegExp(`/u/${author.username}$`));
    await expect(
      page.getByRole('heading', { name: author.fullName }),
    ).toBeVisible({ timeout: 20_000 });
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });

  test('no desktop, trocar de página pelo atalho do perfil abre no topo @smoke', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop-chromium',
      'o cartão fixo do perfil é só do desktop',
    );
    const author = await authorWithFullFeed('cartaotopo');
    await applySession(page, author);
    await page.goto('/feed');
    await expect(page.locator('article').first()).toBeVisible({
      timeout: 20_000,
    });

    // Ida e volta ao perfil sem rolagem para esquentar a rota
    // (chunk e dados em cache) — ver a nota no teste do celular.
    const card = page.locator('aside[aria-label="Seu perfil"]');
    await card.getByRole('link', { name: 'Perfil', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: author.fullName }),
    ).toBeVisible({ timeout: 20_000 });
    await page.getByRole('link', { name: 'MyPortfy — Comunidade' }).click();
    await expect(page.locator('article').first()).toBeVisible({
      timeout: 20_000,
    });
    // Espera o reset da volta assentar antes de rolar (ver a nota
    // no teste do celular).
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

    await scrollFeedDownTo(page, 900);

    // O cartão do perfil é fixo (sticky): o atalho Perfil continua
    // na tela com o feed rolado, e clicar nele não rola o feed.
    await card.getByRole('link', { name: 'Perfil', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/u/${author.username}$`));
    await expect(
      page.getByRole('heading', { name: author.fullName }),
    ).toBeVisible({ timeout: 20_000 });
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });

  test('abrir e fechar o detalhe devolve o feed na mesma posição @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('modalrolagem');
    let middleTitle = '';
    for (let index = 1; index <= 8; index += 1) {
      const title = `Post do modal ${index} de ${author.username}`;
      if (index === 5) middleTitle = title;
      await createPostViaApi(author, {
        title,
        content:
          'Conteúdo para encher o feed da jornada do modal que preserva a rolagem.',
      });
    }
    await applySession(page, author);
    await page.goto('/feed');
    await expect(page.locator('article').first()).toBeVisible({
      timeout: 20_000,
    });

    // A lista é virtualizada (#627): rola em passos de uma tela
    // até o post do meio montar e ficar visível (mesmo padrão da
    // spec da virtualização).
    const card = page
      .locator('article')
      .filter({ hasText: middleTitle })
      .first();
    for (let attempt = 0; attempt < 20; attempt += 1) {
      if (await card.isVisible().catch(() => false)) break;
      await page.evaluate(() => window.scrollBy(0, window.innerHeight));
      await page.waitForTimeout(300);
    }
    await expect(card).toBeVisible();
    await card.scrollIntoViewIfNeeded();
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(400);

    await card.getByText(middleTitle).click();
    const dialog = page.getByRole('dialog', { name: /publicação/i });
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL(/\/post\//);
    // Com o modal aberto, a janela continua na posição do feed: é
    // essa posição que o fechamento tem que devolver.
    const during = await page.evaluate(() => window.scrollY);
    expect(during).toBeGreaterThan(400);

    await dialog.getByRole('button', { name: /fechar publicação/i }).click();
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/\/feed/);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(during);
  });
});
