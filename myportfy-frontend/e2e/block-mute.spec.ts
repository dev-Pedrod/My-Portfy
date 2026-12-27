import { test, expect } from '@playwright/test';
import {
  API_URL,
  applySession,
  createConfirmedUser,
  createPostViaApi,
  ensurePortfolioViaApi,
} from './helpers';

/**
 * Jornada de bloquear/silenciar (#264): silenciar pelo perfil
 * público (/u) esconde o post do feed e dessilenciar nas
 * configurações traz de volta; bloquear também esconde, mas o
 * portfólio continua visível (sem controles sociais, #297) e
 * desbloquear nas configurações restaura o feed.
 */
test.describe('bloquear e silenciar', () => {
  test('silenciar, bloquear e desfazer nas configurações @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('autor');
    const visitor = await createConfirmedUser('visitante');
    await ensurePortfolioViaApi(author);
    const authorTitle = `Post bloqueavel ${author.username}`;
    await createPostViaApi(author, {
      title: authorTitle,
      content: 'Conteúdo do autor para silenciar e bloquear.',
    });

    await applySession(page, visitor);

    // A volta do post ao feed é conferida pela busca da API com a
    // sessão do visitante: o filtro de silenciado/bloqueado é do
    // servidor, e a lista do feed é ordenada por relevância e
    // virtualizada sobre a stack compartilhada — a presença de um
    // post específico, sem engajamento, na primeira janela do feed
    // não é um fato estável de interface (a asserção visual falhou
    // no mobile com o post fora da primeira página). As etapas de
    // silenciar/bloquear e desfazer seguem todas na interface.
    const expectBackInFeed = async () => {
      await expect
        .poll(
          async () => {
            const response = await fetch(
              `${API_URL}/posts?search=${encodeURIComponent(authorTitle)}`,
              { headers: { Cookie: visitor.cookieHeader } },
            );
            const body = (await response.json()) as {
              content?: Array<{ title?: string }>;
            };
            return body.content?.some((post) => post.title === authorTitle);
          },
          { timeout: 20_000 },
        )
        .toBe(true);
    };

    // Antes: o post aparece no feed geral.
    await page.goto('/feed');
    await expect(page.getByText(authorTitle)).toBeVisible({ timeout: 20_000 });

    // Silenciar por 7 dias pelo menu do perfil público.
    await page.goto(`/u/${author.username}`);
    await page.getByRole('button', { name: /Opções de Usuario autor/ }).click();
    await page
      .getByRole('menuitem', { name: /Silenciar Usuario autor/ })
      .click();
    const muteDialog = page.getByRole('dialog', {
      name: /Silenciar Usuario autor/,
    });
    await expect(muteDialog).toBeVisible();
    await muteDialog.getByLabel('Por 7 dias').check();
    await muteDialog.getByRole('button', { name: 'Silenciar' }).click();
    await expect(muteDialog).toBeHidden();

    // Feed sem o autor silenciado.
    await page.goto('/feed');
    await expect(page.getByRole('button', { name: /^geral$/i })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText(authorTitle)).toHaveCount(0);

    // Configurações lista o silenciado e dessilenciar traz de volta.
    await page.goto('/settings');
    const mutedSection = page.getByLabel('Pessoas silenciadas');
    await expect(mutedSection.getByText(`@${author.username}`)).toBeVisible();
    await expect(mutedSection.getByText(/Silenciado até/)).toBeVisible();
    await mutedSection
      .getByRole('button', { name: /Dessilenciar Usuario autor/ })
      .click();
    await expect(
      mutedSection.getByText('Você não silenciou ninguém.'),
    ).toBeVisible();
    await expectBackInFeed();

    // Bloquear pelo perfil, confirmando as consequências.
    await page.goto(`/u/${author.username}`);
    await page.getByRole('button', { name: /Opções de Usuario autor/ }).click();
    await page
      .getByRole('menuitem', { name: /Bloquear Usuario autor/ })
      .click();
    const blockDialog = page.getByRole('dialog', {
      name: /Bloquear Usuario autor/,
    });
    await expect(blockDialog).toBeVisible();
    await expect(
      blockDialog.getByText(/portfólio público .* continua visível/),
    ).toBeVisible();
    await blockDialog.getByRole('button', { name: 'Bloquear' }).click();
    await expect(blockDialog).toBeHidden();

    // Feed sem o autor bloqueado; portfólio continua visível e sem
    // controles sociais (#297). O menu com Desbloquear fica no perfil.
    await page.goto('/feed');
    await expect(page.getByRole('button', { name: /^geral$/i })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText(authorTitle)).toHaveCount(0);
    await page.goto(`/p/${author.username}`);
    await expect(page.getByText(author.fullName).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /^Seguir / })).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: /Opções de Usuario autor/ }),
    ).toHaveCount(0);
    await page.goto(`/u/${author.username}`);
    await page.getByRole('button', { name: /Opções de Usuario autor/ }).click();
    await expect(
      page.getByRole('menuitem', { name: /Desbloquear Usuario autor/ }),
    ).toBeVisible();
    await page.keyboard.press('Escape');

    // Desbloquear nas configurações restaura o feed.
    await page.goto('/settings');
    const blockedSection = page.getByLabel('Pessoas bloqueadas');
    await expect(blockedSection.getByText(`@${author.username}`)).toBeVisible();
    await blockedSection
      .getByRole('button', { name: /Desbloquear Usuario autor/ })
      .click();
    await expect(
      blockedSection.getByText('Você não bloqueou ninguém.'),
    ).toBeVisible();
    await expectBackInFeed();
  });
});
