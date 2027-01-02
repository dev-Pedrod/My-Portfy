import { test, expect } from '@playwright/test';
import { expectNoCriticalAxeViolations, expectVisualBaseline } from './visual';
import {
  applySession,
  createConfirmedUser,
  ensurePortfolioViaApi,
} from './helpers';

/**
 * Regressão visual (desktop e mobile, pelos projetos do Playwright)
 * nas telas-chave estáveis e axe sem violação crítica nas páginas
 * principais. Telas com conteúdo de usuário variável (feed) entram
 * no axe, não no screenshot, para a baseline não depender de dados.
 */
test.describe('regressão visual e acessibilidade', () => {
  // Telas públicas da baseline: deslogadas, sem depender da sessão.
  test.use({ storageState: { cookies: [], origins: [] } });
  test('home', async ({ page }, testInfo) => {
    await page.goto('/');
    await expect(
      page.getByRole('link', { name: /começar grátis|criar conta/i }).first(),
    ).toBeVisible();
    await expectVisualBaseline(page, testInfo, 'home');
    await expectNoCriticalAxeViolations(page);
  });

  test('login', async ({ page }, testInfo) => {
    await page.goto('/signin');
    await expect(page.getByRole('button', { name: /^entrar$/i })).toBeVisible();
    await expectVisualBaseline(page, testInfo, 'signin');
    await expectNoCriticalAxeViolations(page);
  });

  test('portfólio público do semente', async ({ page }, testInfo) => {
    await page.goto('/p/e2eseed');
    await expect(page.getByRole('heading').first()).toBeVisible();
    await expectVisualBaseline(page, testInfo, 'portfolio');
    await expectNoCriticalAxeViolations(page);
  });

  test('feed sem violação crítica de acessibilidade', async ({ page }) => {
    // O feed é privado desde a #601: a auditoria roda com sessão.
    const user = await createConfirmedUser('visual');
    await applySession(page, user);
    await page.goto('/feed');
    await expect(
      page.getByRole('button', { name: /criar publicação/i }).first(),
    ).toBeVisible();
    await expectNoCriticalAxeViolations(page);
  });
});

/**
 * Botão escuro é regressão de identidade (#281): navy é cor de texto,
 * nunca fundo de botão. A varredura lê o fundo computado de todo
 * botão visível das telas principais e reprova luminância de fundo
 * navy/preta; o segmentado do feed e o botão flutuante do portfólio
 * (ofensores originais) são conferidos pelo nome.
 */
async function expectNoDarkButtons(page: import('@playwright/test').Page) {
  const dark = await page.evaluate(() => {
    const luminance = (rgb: string) => {
      const parts = rgb.match(/[\d.]+/g)?.map(Number) ?? [];
      const [r, g, b, a = 1] = parts;
      if (a === 0) return 1;
      const channel = (value: number) => {
        const c = value / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    };
    return Array.from(document.querySelectorAll('button, a'))
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return (
          rect.width > 0 &&
          rect.height > 0 &&
          style.visibility !== 'hidden' &&
          luminance(style.backgroundColor) < 0.03
        );
      })
      .map(
        (element) =>
          `${element.tagName}: ${element.textContent?.trim().slice(0, 40)}`,
      );
  });
  expect(dark, 'botões com fundo escuro fora da identidade').toEqual([]);
}

test.describe('identidade clara sem botão escuro', () => {
  test('feed e portfólio do dono @smoke', async ({ page }) => {
    // Usuário descartável próprio: a sessão do semente é compartilhada
    // pelos projetos desktop/mobile e por outras jornadas em paralelo,
    // e a rotação do refresh token derrubava esta tela no mobile.
    const owner = await createConfirmedUser('visual');
    await ensurePortfolioViaApi(owner);
    await applySession(page, owner);

    // Escopo explícito: a preferência lembrada (Seguindo) de outro
    // teste não pode mudar o que esta jornada confere. O feed nasce
    // em tela de carregamento até a query responder; sob carga
    // paralela do CI isso passa do timeout padrão de 10s.
    await page.goto('/feed?scope=general');
    await expect(page.getByRole('button', { name: /^geral$/i })).toBeVisible({
      timeout: 30_000,
    });
    await expectNoDarkButtons(page);

    // Aba de texto ativa: fundo transparente, texto navy em negrito
    // e risquinho menta embaixo (sem pílula preenchida).
    const active = page.getByRole('button', { name: /^geral$/i });
    await expect(active).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(active).toHaveCSS('color', 'rgb(16, 21, 34)');
    await expect(active).toHaveCSS('font-weight', '800');
    await expect(active).toHaveCSS('border-bottom-color', 'rgb(92, 235, 174)');

    await page.goto(`/p/${owner.username}`);
    await expect(page.getByRole('heading').first()).toBeVisible({
      timeout: 30_000,
    });
    await expectNoDarkButtons(page);
    const edit = page.getByRole('link', { name: /editar portfólio/i });
    await expect(edit.first()).toBeVisible({ timeout: 30_000 });
    await expect(edit.first()).toHaveCSS(
      'background-color',
      'rgb(92, 235, 174)',
    );
  });
});
