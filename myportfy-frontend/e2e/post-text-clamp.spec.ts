import { test, expect, type Locator } from '@playwright/test';
import { applySession, createConfirmedUser, createPostViaApi } from './helpers';

/**
 * Jornada do "Ver mais" do texto do post (#1064): o botão só
 * aparece quando a prévia de 3 linhas ESCONDE texto de verdade
 * (medido no layout), não pela contagem de caracteres. No
 * computador, texto de 100+ caracteres que cabe inteiro nas 3
 * linhas não ganha botão; texto cortado ganha, expande e recolhe.
 * Roda em desktop e mobile (nos dois a decisão é a medida).
 */

// 108 caracteres: pela regra antiga (mais de 99) ganhava o botão
// mesmo cabendo inteiro — é o relato da #1064.
const FITS_TEXT =
  'Publicação de texto corrido que, na largura do computador, cabe inteira nas três linhas da prévia do cartão.';
const LONG_TEXT = `${FITS_TEXT} ${FITS_TEXT} ${FITS_TEXT} Trecho final que a prévia esconde.`;

async function textBlockMetrics(toggle: Locator) {
  return toggle.evaluate((button) => {
    const clamped = button.parentElement?.querySelector('div');
    if (!clamped) return null;
    return {
      height: clamped.getBoundingClientRect().height,
      scrollHeight: clamped.scrollHeight,
      clientHeight: clamped.clientHeight,
    };
  });
}

test.describe('"Ver mais" do texto do post (#1064)', () => {
  test('texto que cabe não ganha o botão; texto cortado ganha, expande e recolhe @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('autor');
    const reader = await createConfirmedUser('leitor');
    const fitsTitle = `Cabe inteiro ${author.username}`;
    const longTitle = `Texto cortado ${author.username}`;
    await createPostViaApi(author, { title: fitsTitle, content: FITS_TEXT });
    await createPostViaApi(author, { title: longTitle, content: LONG_TEXT });

    await applySession(page, reader);
    await page.goto('/feed?scope=general');

    // Caso do relato: o texto aparece inteiro e NÃO há botão,
    // embora passe de 99 caracteres.
    const fitsCard = page
      .locator('article')
      .filter({ hasText: fitsTitle })
      .first();
    await expect(fitsCard).toBeVisible({ timeout: 20_000 });
    await expect(fitsCard.getByText(FITS_TEXT)).toBeVisible();
    await expect(
      fitsCard.getByRole('button', { name: 'Ver mais' }),
    ).toHaveCount(0);

    // Caso cortado: há botão e a medida confirma o corte
    // (o conteúdo do bloco é maior que a prévia de 3 linhas).
    const longCard = page
      .locator('article')
      .filter({ hasText: longTitle })
      .first();
    await expect(longCard).toBeVisible({ timeout: 20_000 });
    const showMore = longCard.getByRole('button', { name: 'Ver mais' });
    await expect(showMore).toBeVisible();
    const clamped = await textBlockMetrics(showMore);
    expect(clamped).not.toBeNull();
    expect(clamped!.scrollHeight).toBeGreaterThan(clamped!.clientHeight);

    // Expandir mostra o texto inteiro (o bloco cresce e o fim do
    // texto aparece); recolher volta à prévia.
    await showMore.click();
    const hide = longCard.getByRole('button', { name: 'Ocultar' });
    await expect(hide).toBeVisible();
    await expect(
      longCard.getByText(/Trecho final que a prévia esconde/),
    ).toBeVisible();
    const expanded = await textBlockMetrics(hide);
    expect(expanded).not.toBeNull();
    expect(expanded!.height).toBeGreaterThan(clamped!.height);

    await hide.click();
    await expect(
      longCard.getByRole('button', { name: 'Ver mais' }),
    ).toBeVisible();
    const reclamped = await textBlockMetrics(
      longCard.getByRole('button', { name: 'Ver mais' }),
    );
    expect(reclamped).not.toBeNull();
    expect(reclamped!.height).toBeCloseTo(clamped!.height, 0);
  });
});
