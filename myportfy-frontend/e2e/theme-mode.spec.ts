import { expect, test, type Page } from '@playwright/test';

/**
 * Jornada do modo escuro (#873): a troca mora só nas Configurações
 * (cartão Aparência, sol/lua em ícone e "Sistema" em texto); o
 * primeiro acesso é sempre claro; a escolha persiste no aparelho
 * (localStorage) ao recarregar, e voltar ao Claro restaura o tema.
 *
 * A âncora do cartão espera até 30s: no projeto mobile, sob a stack
 * do CI carregada, a primeira pintura das Configurações já passou
 * dos 10s padrão do expect (falha repetida no PR #895, sem erro de
 * aplicação no log) — a espera é da página, as asserções são as mesmas.
 */

const DARK_BACKGROUND = 'rgb(13, 18, 32)';
const LIGHT_BACKGROUND = 'rgb(252, 252, 252)';

function bodyBackground(page: Page): Promise<string> {
  return page.evaluate(
    () => window.getComputedStyle(document.body).backgroundColor,
  );
}

function storedMode(page: Page): Promise<string | null> {
  return page.evaluate(() =>
    window.localStorage.getItem('myportfy:theme-mode'),
  );
}

test.describe('aparência', () => {
  test('trocar para Escuro nas configurações aplica e persiste o tema @smoke', async ({
    page,
  }) => {
    await page.goto('/settings');

    const group = page.getByRole('group', { name: 'Aparência' });
    await expect(group).toBeVisible({ timeout: 30_000 });
    const claro = group.getByRole('button', { name: 'Claro' });
    const escuro = group.getByRole('button', { name: 'Escuro' });
    const sistema = group.getByRole('button', { name: 'Sistema' });

    // Primeiro acesso: claro, sem nada gravado neste aparelho.
    await expect(claro).toHaveAttribute('aria-pressed', 'true');
    await expect(escuro).toHaveAttribute('aria-pressed', 'false');
    await expect(sistema).toHaveAttribute('aria-pressed', 'false');
    expect(await bodyBackground(page)).toBe(LIGHT_BACKGROUND);
    expect(await storedMode(page)).toBeNull();

    await escuro.click();
    await expect(escuro).toHaveAttribute('aria-pressed', 'true');
    await expect(claro).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(() => bodyBackground(page)).toBe(DARK_BACKGROUND);
    expect(await storedMode(page)).toBe('dark');

    // Persiste ao recarregar a página.
    await page.reload();
    await expect(group).toBeVisible({ timeout: 30_000 });
    await expect(escuro).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => bodyBackground(page)).toBe(DARK_BACKGROUND);

    // Voltar ao Claro restaura o tema, também persistido.
    await claro.click();
    await expect(claro).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => bodyBackground(page)).toBe(LIGHT_BACKGROUND);
    expect(await storedMode(page)).toBe('light');

    await page.reload();
    await expect(group).toBeVisible({ timeout: 30_000 });
    await expect(claro).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => bodyBackground(page)).toBe(LIGHT_BACKGROUND);
  });
});
