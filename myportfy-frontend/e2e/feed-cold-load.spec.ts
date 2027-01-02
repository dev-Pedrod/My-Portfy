import { test, expect, type Page } from '@playwright/test';
import {
  applySession,
  createConfirmedUser,
  createPostViaApi,
  type E2eUser,
} from './helpers';

/**
 * Regressão da #920: na carga fria do feed (cache vazio, skeleton
 * de carga na tela), a margem de rolagem da lista virtualizada era
 * medida uma única vez na montagem — com os 3 skeletons de mídia
 * 1:1 acima da lista — e ficava maior que a real pela sessão
 * inteira (no desktop, ~2,5 mil px). Quando os dados chegavam e o
 * skeleton saía, o virtualizador continuava montando a janela
 * atrasada por essa diferença: rolar fundo caía no vazio, com os
 * posts montados apenas no topo. Por isso o defeito só aparece em
 * carga fria (reload, primeira visita); com cache quente não há
 * skeleton na montagem, a margem mede certo e o feed funciona.
 *
 * O defeito não pode acontecer em nenhuma dimensão de dispositivo:
 * a jornada roda parametrizada na matriz de larguras de referência
 * (celular, tablet e desktop), somada aos projetos desktop/mobile
 * da suíte. Critério de aceite, em todas: rolagem profunda em
 * carga fria, com a página PARADA na posição, sem nenhum trecho
 * vazio — a janela montada cobre a viewport na profundidade.
 *
 * Cada caso segura a primeira resposta da lista numa comporta
 * para garantir a pré-condição (lista montada com o skeleton na
 * tela), solta, rola direto a 3000px e exige a janela cobrindo a
 * viewport. Sem a correção, os itens montados ficam nos índices
 * 0..4 e o centro da viewport fica vazio.
 */
const VIEWPORTS = [
  { name: 'celular 360x740', width: 360, height: 740 },
  { name: 'celular 390x844', width: 390, height: 844 },
  { name: 'tablet 768x1024', width: 768, height: 1024 },
  { name: 'desktop 1280x800', width: 1280, height: 800 },
  { name: 'desktop 1440x900', width: 1440, height: 900 },
] as const;

test.describe('feed em carga fria (#920)', () => {
  let author: E2eUser;
  let visitor: E2eUser;

  test.beforeAll(async () => {
    test.setTimeout(180_000);
    author = await createConfirmedUser('autor');
    visitor = await createConfirmedUser('visitante');
    const total = 24;
    for (let i = 1; i <= total; i += 1) {
      await createPostViaApi(author, {
        title: `Post da carga fria ${i} de ${author.username}`,
        content:
          'Conteúdo do post da carga fria, com texto suficiente para o card ter a altura de um post de texto comum no feed.',
      });
    }
  });

  for (const viewport of VIEWPORTS) {
    test(`rolagem funda após carga fria monta a janela da viewport (${viewport.name}) @smoke`, async ({
      page,
    }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      });
      await coldLoadAndScrollDeep(page);
    });
  }

  async function coldLoadAndScrollDeep(page: Page) {
    await applySession(page, visitor);

    // Comporta só na PRIMEIRA resposta da lista do feed: as
    // seguintes (paginação) passam direto.
    let releaseFirstPage!: () => void;
    const firstPageGate = new Promise<void>((resolve) => {
      releaseFirstPage = resolve;
    });
    let firstPageHeld = false;
    await page.route(/\/api\/posts(\?|$)/, async (route) => {
      if (route.request().method() !== 'GET' || firstPageHeld) {
        return route.continue();
      }
      firstPageHeld = true;
      await firstPageGate;
      return route.continue();
    });

    await page.goto('/feed');

    // Pré-condição do defeito: o skeleton de carga está na tela
    // enquanto a primeira página não volta — foi com ele acima da
    // lista que a margem era medida na montagem.
    await expect(
      page
        .getByRole('status')
        .filter({ hasText: 'Carregando publicações' })
        .first(),
    ).toBeAttached();

    releaseFirstPage();

    const articles = page.locator('article');
    await expect(articles.first()).toBeVisible();

    // Salto direto a 3000px (a rolagem da página é suave: espera
    // assentar na posição antes de conferir a janela montada).
    await page.evaluate(() => window.scrollTo(0, 3000));
    await expect
      .poll(() => page.evaluate(() => window.scrollY), { timeout: 10_000 })
      .toBeGreaterThanOrEqual(2999);

    // Página parada na posição: (a) um post montado cobre o centro
    // da viewport — com o defeito, o centro fica no vazio (nenhum
    // article ali); (b) o índice desse post e o maior índice
    // montado mostram a janela na profundidade da rolagem, não
    // presa no topo.
    //
    // As condições fortes são cobradas por poll, com os MESMOS
    // limiares: com o defeito real da #920 elas nunca se satisfazem
    // (centro vazio = -1, índices presos no topo em ≤ ~4), então a
    // guarda não enfraquece. O poll só remove a corrida da leitura
    // única, que reprovava PRs sem relação quando o virtualizador
    // assentava a janela um instante depois da leitura (#1010).
    const centerIndex = async () =>
      page.evaluate(() => {
        const element = document.elementFromPoint(
          window.innerWidth / 2,
          window.innerHeight / 2,
        );
        const item = element?.closest('[data-index]');
        return item ? Number(item.getAttribute('data-index')) : -1;
      });
    await expect
      .poll(centerIndex, { timeout: 10_000 })
      .toBeGreaterThanOrEqual(4);

    const maxMountedIndex = async () =>
      page.evaluate(() => {
        const indexes = Array.from(
          document.querySelectorAll('[data-index]'),
        ).map((element) => Number(element.getAttribute('data-index')));
        return indexes.length > 0 ? Math.max(...indexes) : -1;
      });
    await expect
      .poll(maxMountedIndex, { timeout: 10_000 })
      .toBeGreaterThanOrEqual(8);
  }
});
