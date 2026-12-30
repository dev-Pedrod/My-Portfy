import { test, expect, type Locator, type Page } from '@playwright/test';

import { applySession, createConfirmedUser, createPostViaApi } from './helpers';

// Regressão da #1069: trocar de aba no próprio perfil (Publicações,
// Editar perfil, Configurações) voltava a rolagem ao topo, como se
// fosse troca de página — montar a aba rolava ao topo e os atalhos
// passavam pelas rotas de redirecionamento /profile e /settings.
// A troca de aba é na mesma página: a rolagem de quem trocou se
// preserva. (A troca de página de verdade abrindo no topo é a
// #841, coberta em navigation-scroll.spec.ts.)
test.describe('rolagem ao trocar de aba no perfil (#1069)', () => {
  // Posts bastantes para a aba Publicações passar de uma viewport:
  // sem altura rolável, não há posição para preservar nem prova.
  async function ownProfileWithPosts(label: string) {
    const author = await createConfirmedUser(label);
    for (let index = 1; index <= 10; index += 1) {
      await createPostViaApi(author, {
        title: `Post da troca de aba ${index} de ${author.username}`,
        content:
          'Conteúdo para dar altura à aba de publicações na jornada de rolagem do perfil.',
      });
    }
    return author;
  }

  // Espera a rolagem assentar (o CSS global rola suave) e devolve
  // a posição estável: duas leituras iguais seguidas.
  async function settledScrollY(page: Page): Promise<number> {
    let last = -1;
    await expect
      .poll(
        async () => {
          const y = await page.evaluate(() => window.scrollY);
          const stable = y === last;
          last = y;
          return stable;
        },
        { timeout: 10_000 },
      )
      .toBe(true);
    return last;
  }

  // A posição preservada pode diferir por poucos pixels (alinhar a
  // aba na tela, alturas arredondadas); o defeito levava a ZERO,
  // que é o que a tolerância separa da posição de verdade.
  async function expectScrollPreserved(page: Page, expected: number) {
    await expect
      .poll(
        async () => {
          const y = await page.evaluate(() => window.scrollY);
          return Math.abs(y - expected);
        },
        { timeout: 10_000 },
      )
      .toBeLessThanOrEqual(24);
  }

  // Espera o alvo ser o elemento atingível no centro dele antes de
  // tocar (mesma lição de navigation-scroll.spec.ts: com a página
  // montando sob as barras fixas, o clique comum pode morrer
  // coberto por outro elemento, sem dizer onde travou).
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

  // Toca no centro do alvo sem o scrollIntoView do click() comum:
  // rolar antes de tocar recolheria a barra superior do celular
  // (#758) e o toque cairia em outro elemento (idem
  // navigation-scroll.spec.ts).
  async function tapLocator(page: Page, target: Locator) {
    const box = await target.boundingBox();
    if (!box) {
      throw new Error('tapLocator: o alvo não tem caixa visível para tocar');
    }
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  }

  test('trocar de aba no próprio perfil preserva a rolagem @smoke', async ({
    page,
  }) => {
    const author = await ownProfileWithPosts('abapreserva');
    await applySession(page, author);
    await page.goto(`/u/${author.username}`);
    await expect(
      page.getByRole('heading', { name: author.fullName }),
    ).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('article').first()).toBeVisible({
      timeout: 20_000,
    });

    // Desce bem além das abas e volta até elas aparecerem: é
    // dessa posição (longe do topo) que a troca de aba acontece
    // no uso real, e é ela que tem que sobreviver à troca.
    await page.evaluate(() =>
      window.scrollTo(0, document.documentElement.scrollHeight),
    );
    const editTab = page.getByRole('tab', { name: 'Editar perfil' });
    await editTab.scrollIntoViewIfNeeded();
    const before = await settledScrollY(page);
    expect(before).toBeGreaterThan(100);

    await editTab.click();
    await expect(page).toHaveURL(/\?aba=editar/);
    await expect(page.getByLabel(/biografia/i)).toBeVisible({
      timeout: 20_000,
    });
    await expectScrollPreserved(page, before);

    await page.getByRole('tab', { name: 'Configurações' }).click();
    await expect(page).toHaveURL(/\?aba=configuracoes/);
    await expect(page.getByLabel('Senha atual', { exact: true })).toBeVisible({
      timeout: 20_000,
    });
    await expectScrollPreserved(page, before);

    await page.getByRole('tab', { name: 'Publicações' }).click();
    await expect(page).toHaveURL(new RegExp(`/u/${author.username}$`));
    await expect(page.locator('article').first()).toBeVisible({
      timeout: 20_000,
    });
    await expectScrollPreserved(page, before);
  });

  test('no celular, o atalho do menu para Configurações preserva a rolagem @smoke', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'mobile-chromium',
      'o menu em drawer é só do celular',
    );
    const author = await ownProfileWithPosts('menupreserva');
    await applySession(page, author);
    await page.goto(`/u/${author.username}`);
    await expect(
      page.getByRole('heading', { name: author.fullName }),
    ).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('article').first()).toBeVisible({
      timeout: 20_000,
    });

    // Expande a lista antes de medir qualquer rolagem: a aba
    // nasce só com a prévia de 1 post que vem no perfil (os
    // demais ficam atrás do "Ver todos os posts", em página de
    // 10), então sem expandir a profundidade da página é só o
    // cabeçalho mais um cartão — e era a altura do cabeçalho
    // quem fazia a página "profunda": ~270 com o da #1045, ~135
    // com o mais baixo da #1107. A lista é virtualizada (nem
    // todos os <article> montam ao mesmo tempo), então a prova
    // de lista inteira é descer uma viewport por vez até o post
    // mais antigo (o nº 1, fim da lista) montar. Com os 10
    // posts dentro, a profundidade vem do conteúdo.
    await page.getByRole('button', { name: 'Ver todos os posts' }).click();
    await expect(
      page.getByRole('button', { name: 'Ver todos os posts' }),
    ).toHaveCount(0);
    const oldestPost = page.getByRole('heading', {
      name: `Post da troca de aba 1 de ${author.username}`,
    });
    await expect
      .poll(
        async () => {
          await page.evaluate(() => window.scrollBy(0, window.innerHeight));
          return oldestPost.count();
        },
        { timeout: 30_000 },
      )
      .toBeGreaterThan(0);

    // Rola até o fim real da página e sobe até uma posição
    // longe do topo: a subida traz a barra superior de volta
    // (#758). Ir ao fim (e não a uma altura fixa) porque a
    // altura útil da página varia enquanto o conteúdo assenta.
    // O piso é 200 — fundo de verdade, longe do topo, sem
    // casar com a altura de um cabeçalho específico: quem
    // garante a profundidade são os 10 posts expandidos acima.
    // A posição preservada para em 400 no máximo: a aba
    // Configurações, destino do atalho, é mais curta que a
    // lista expandida, e uma posição além da rolagem dela
    // seria cortada pelo navegador na troca, sem relação com
    // o defeito da #1069.
    await page.evaluate(() =>
      window.scrollTo(0, document.documentElement.scrollHeight),
    );
    const deep = await settledScrollY(page);
    expect(deep).toBeGreaterThan(200);
    await page.evaluate(
      (y) => window.scrollTo(0, y),
      Math.max(150, Math.min(deep - 250, 400)),
    );
    const before = await settledScrollY(page);
    expect(before).toBeGreaterThan(100);

    const menuButton = page.getByRole('button', { name: /abrir menu/i });
    await waitForHitTarget(menuButton);
    await tapLocator(page, menuButton);
    const drawer = page.getByRole('dialog', { name: 'Menu' });
    await expect(drawer).toBeVisible();

    // O atalho vai direto para a aba (sem o desvio por /settings
    // que desmontava a página): a rolagem fica onde estava.
    await drawer.getByRole('link', { name: 'Configurações' }).click();
    await expect(page).toHaveURL(/\?aba=configuracoes/);
    await expect(page.getByLabel('Senha atual', { exact: true })).toBeVisible({
      timeout: 20_000,
    });
    await expectScrollPreserved(page, before);
  });
});
