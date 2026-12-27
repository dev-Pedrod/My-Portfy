import { expect, test, type Page } from '@playwright/test';

import { applySession, createConfirmedUser } from './helpers';

/**
 * Jornada do modo escuro (#873): a troca mora só nas Configurações
 * (cartão Aparência, sol/lua em ícone e "Sistema" em texto); o
 * primeiro acesso é sempre claro; a escolha persiste no aparelho
 * (localStorage) ao recarregar, e voltar ao Claro restaura o tema.
 *
 * A âncora do cartão espera até 30s: sob a stack do CI carregada, a
 * primeira pintura das Configurações pode passar dos 10s padrão do
 * expect — a espera é da página, as asserções são as mesmas.
 *
 * A jornada usa usuário próprio (padrão da suíte: o semente é só
 * leitura): ela recarrega a página, e cada recarga renova a sessão
 * pela rotação do refresh token. Com a sessão compartilhada do
 * semente, os projetos desktop e mobile rodando em paralelo
 * disputavam a mesma família de tokens — o perdedor recebia
 * TOKEN_REUSED, a família era revogada e as Configurações nunca
 * abriam no projeto mobile (falha repetida no PR #895, com o
 * TOKEN_REUSED registrado no log da stack).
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
    const user = await createConfirmedUser('aparencia');
    await applySession(page, user);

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
