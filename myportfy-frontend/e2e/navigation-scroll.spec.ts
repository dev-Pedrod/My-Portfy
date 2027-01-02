import { test, expect, type Locator, type Page } from '@playwright/test';

import {
  addPhotoToPost,
  applySession,
  createConfirmedUser,
  createPostViaApi,
} from './helpers';

/**
 * Escopo do post aberto. No PC é o diálogo do detalhe (#1109);
 * no celular (até 820px) o post aberto é uma PÁGINA (#1156):
 * não há papel de diálogo e quem contém o detalhe é a casca da
 * página — a div direta do body que abriga a barra "Publicação"
 * (o botão Voltar mora nela desde a primeira pintura).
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

// Regressão da #841: trocar de página herdava a rolagem da página
// anterior (a página nova abria no meio, com o cabeçalho cortado).
// O modal da publicação não é troca de página: fechar devolve o
// feed na posição em que estava. No celular, desde a #1156 o
// post aberto é uma página: ela guarda a posição do feed ao
// abrir e devolve no fechamento — o mesmo contrato, conferido
// nos dois modos.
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

  // Espera o alvo ser o elemento atingível no centro dele antes
  // de clicar. Com o feed montando a lista virtualizada sob a
  // barra fixa, um <article> do <main> pode cobrir o link do
  // menu inferior bem no instante do clique: o link está
  // visível, habilitado e estável, mas o hit test do Playwright
  // nunca passa e o click repete até o timeout global do teste,
  // sem dizer onde travou (visto no CI: mais de cem tentativas
  // de clique seguidas no aquecimento desta spec). O poll lê o
  // elementFromPoint no centro da caixa do alvo e só libera
  // quando o atingido é o próprio alvo ou um descendente dele;
  // se a cobertura não passar, a falha é a mensagem deste poll,
  // legível, e não o timeout mudo do click.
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

  // Toca no centro do alvo com eventos de ponteiro crus, sem o
  // scrollIntoView que o click() do Playwright faz antes de
  // clicar. Um toque de dedo de verdade não rola a página antes
  // de tocar — mas o click() rola, e no menu inferior essa
  // rolagem é o que quebra o clique: rolar para baixo recolhe a
  // barra deslizante do celular (#758: progresso proporcional ao
  // deslocamento, retorno só rolando para cima), um <article> do
  // <main> passa a interceptar os eventos de ponteiro no ponto
  // do link e o Playwright repete o clique sem nunca rolar de
  // volta — a barra não retorna e o clique morre no timeout
  // global (visto no CI já com o waitForHitTarget passando: em
  // repouso o ponto era do link e deixava de ser durante o
  // próprio clique). O mouse.click no centro da caixa dispara os
  // eventos no ponto como ele está, sem rolar nada; quem prova
  // que o toque caiu no link são as asserções seguintes (URL,
  // título, scrollY), que não se cumpririam se o toque caísse no
  // artigo.
  async function tapLocator(page: Page, target: Locator) {
    const box = await target.boundingBox();
    if (!box) {
      throw new Error('tapLocator: o alvo não tem caixa visível para tocar');
    }
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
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
    const profileLink = bar.getByRole('link', { name: /perfil/i });
    await waitForHitTarget(profileLink);
    await tapLocator(page, profileLink);
    await expect(
      page.getByRole('heading', { name: author.fullName }),
    ).toBeVisible({ timeout: 20_000 });
    const feedLink = bar.getByRole('link', { name: /comunidade/i });
    await waitForHitTarget(feedLink);
    await tapLocator(page, feedLink);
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
    await expect
      .poll(async () => {
        const box = await profileLink.boundingBox();
        const viewport = page.viewportSize();
        return Boolean(
          box && viewport && box.y + box.height <= viewport.height + 1,
        );
      })
      .toBe(true);
    // Estar dentro da viewport não basta: espera também o link
    // ser o elemento atingível no centro dele (ver
    // waitForHitTarget) e toca sem rolar (ver tapLocator) — o
    // clique comum rolaria a página e recolheria a barra de
    // novo bem no instante da prova.
    await waitForHitTarget(profileLink);

    await tapLocator(page, profileLink);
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
    await page.getByRole('link', { name: 'MyPortfy: Comunidade' }).click();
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
      const postId = await createPostViaApi(author, {
        title,
        content:
          'Conteúdo para encher o feed da jornada do modal que preserva a rolagem.',
      });
      // O post que a jornada abre ganha foto: sem foto ele não
      // abre no PC (#1109) e o modal nem existiria no desktop.
      if (index === 5) await addPhotoToPost(author, postId);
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

    // Quem precisa estar na tela é o TÍTULO (é nele o clique),
    // não o <article> inteiro: com a foto (#1109), o post passa
    // de uma viewport de altura e o scrollIntoViewIfNeeded do
    // artigo brigava com a lista virtualizada — a janela
    // remontava durante a rolagem e o título nunca era o
    // elemento atingível no centro dele (o poll do
    // waitForHitTarget estourava os 20s no CI). Rola em passos
    // até o título montar dentro da viewport e centraliza ele:
    // longe da navbar fixa e do rodapé, é a posição estável
    // para o clique. A condição de parada é o título CRUZAR a
    // viewport (qualquer parte visível): a faixa de interseção é
    // maior que o passo de uma tela, então a rolagem em passos
    // não pula por cima dele; quem põe o título na posição
    // exata é a centralização seguinte.
    const titleText = card.getByText(middleTitle);
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const box = await titleText
        .boundingBox({ timeout: 1_000 })
        .catch(() => null);
      const viewport = page.viewportSize();
      if (box && viewport && box.y + box.height > 0 && box.y < viewport.height)
        break;
      await page.evaluate(() => window.scrollBy(0, window.innerHeight));
      await page.waitForTimeout(300);
    }
    await titleText.evaluate((element) =>
      element.scrollIntoView({ block: 'center' }),
    );
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(400);

    // O clique que abre o detalhe corre a mesma corrida da
    // lista virtualizada: espera o título ser o elemento
    // atingível no centro dele antes de clicar (ver
    // waitForHitTarget).
    await waitForHitTarget(titleText);
    // A posição do feed no momento do clique: é ela que o
    // fechamento tem que devolver, nos dois modos.
    const feedPosition = await page.evaluate(() => window.scrollY);
    await titleText.click();
    const dialog = detailScope(page);
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL(/\/post\//);
    // No PC, com o modal aberto, a janela continua na posição do
    // feed — e é essa posição que o fechamento devolve. No
    // celular (#1156) a janela passa a ser a página do post e
    // abre no topo; a posição do feed fica guardada na abertura
    // e volta no fechamento.
    const pageMode = (page.viewportSize()?.width ?? 0) <= 820;
    let during = 0;
    if (pageMode) {
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    } else {
      during = await page.evaluate(() => window.scrollY);
      expect(during).toBeGreaterThan(400);
    }

    // Fecha pelo controle visível no tamanho atual: no celular a
    // top bar do detalhe (#1037) fecha pela seta "Voltar"; no
    // desktop, pelo X "Fechar publicação".
    await dialog
      .getByRole('button', { name: /fechar publicação|voltar/i })
      .locator('visible=true')
      .first()
      .click();
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/\/feed/);
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBe(pageMode ? feedPosition : during);
  });
});
