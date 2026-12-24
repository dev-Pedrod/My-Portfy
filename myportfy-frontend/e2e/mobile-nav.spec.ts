import { test, expect } from '@playwright/test';

import { applySession, createConfirmedUser } from './helpers';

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
});

test.describe('topo do celular (#543)', () => {
  test('marca vira o "M" e a busca fica aberta, sem lupa @smoke', async ({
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

    // A busca já nasce aberta: digitar e enviar leva à tela de busca
    // sem nenhum toque prévio em lupa.
    const search = page.getByRole('searchbox', {
      name: /buscar usuários, postagens e portfólios/i,
    });
    await expect(search).toBeVisible();
    await search.fill('topobusca');
    await search.press('Enter');
    await expect(page).toHaveURL(/\/busca\?q=topobusca/);
  });
});

test.describe('faixa do perfil no feed do celular (#544)', () => {
  test('cartão vira faixa plana com os atalhos em linha de textos @smoke', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'mobile-chromium',
      'a faixa do perfil é só do celular',
    );
    const user = await createConfirmedUser('faixaperfil');
    await applySession(page, user);
    await page.goto('/feed');

    const card = page.locator('aside[aria-label="Seu perfil"]');
    await expect(card).toBeVisible();

    // Faixa plana: sem sombra e sem borda, como um post.
    const style = await card.evaluate((el) => {
      const cs = getComputedStyle(el);
      return { shadow: cs.boxShadow, borderTop: cs.borderTopWidth };
    });
    expect(style.shadow).toBe('none');
    expect(style.borderTop).toBe('0px');

    // Foto pequena ao lado do nome, e os cinco atalhos acessíveis.
    const avatar = card.locator('img').first();
    const avatarBox = await avatar.boundingBox();
    expect(avatarBox).not.toBeNull();
    expect(avatarBox!.height).toBeGreaterThanOrEqual(40);
    expect(avatarBox!.height).toBeLessThanOrEqual(56);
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
