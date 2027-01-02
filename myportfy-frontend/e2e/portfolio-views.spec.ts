import { expect, test } from '@playwright/test';

import { API_URL, createConfirmedUser, ensurePortfolioViaApi } from './helpers';

/**
 * Beacon de visualização da página pública do portfólio (#879):
 * abrir a página pública dispara POST /templates/{publicId}/views
 * depois da exibição. Nenhum contador é exposto pela API, então a
 * jornada confere a chamada do beacon (requisição + 204), não um
 * número — a contagem em si é provada nos testes de integração do
 * back, que leem a tabela interna.
 */
test.describe('visualização do portfólio público', () => {
  test('abrir a página pública dispara o beacon de visualização @smoke', async ({
    page,
  }) => {
    const owner = await createConfirmedUser('portfolio-views');
    await ensurePortfolioViaApi(owner);

    const read = await fetch(
      `${API_URL}/templates/by-username/${owner.username}`,
    );
    expect(read.ok).toBeTruthy();
    const portfolio = (await read.json()) as { publicId: string };
    expect(portfolio.publicId).toBeTruthy();

    // Visitante anônimo: sem a sessão salva do setup.
    await page.context().clearCookies();
    await page.goto('/signin');
    await page.evaluate(() => localStorage.clear());

    const beaconResponse = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        response.url().includes(`/templates/${portfolio.publicId}/views`),
    );
    await page.goto(`/p/${owner.username}`);
    // Portfólio padrão recém-criado: o título do herói é o padrão.
    await expect(
      page.getByRole('heading', { name: /olá, eu sou/i }),
    ).toBeVisible();

    const response = await beaconResponse;
    expect(response.status()).toBe(204);
    // Primeira visita anônima: o servidor emite o cookie de
    // visitante nesta resposta e o navegador o guarda (httpOnly,
    // Path na raiz — #906: o caminho restrito à API de templates
    // não casava com a origem direta de desenvolvimento e o
    // cookie nunca voltava). A asserção lê o efeito no
    // navegador, não o cabeçalho cru: o `headers()` do Playwright
    // não expõe `set-cookie` de forma confiável (no CI do PR #897 a
    // resposta 204 chegou sem o cabeçalho visível, com a emissão
    // provada pelos testes de integração do back).
    const cookies = await page.context().cookies();
    const visitor = cookies.find((cookie) => cookie.name === 'visitor_id');
    expect(visitor).toBeTruthy();
    expect(visitor?.httpOnly).toBe(true);
    expect(visitor?.path).toBe('/');
  });
});
