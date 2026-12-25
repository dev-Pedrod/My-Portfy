import { test, expect, type Page, type TestInfo } from '@playwright/test';
import {
  API_URL,
  applySession,
  createConfirmedUser,
  createPostViaApi,
} from './helpers';

/**
 * Troca a ordenação do feed: no desktop pelas abas de texto; no
 * celular pelo seletor compacto com menu (#557).
 */
async function selectSort(
  page: Page,
  testInfo: TestInfo,
  label: 'Mais recentes' | 'Relevância',
) {
  if (testInfo.project.name === 'mobile-chromium') {
    await page.getByRole('button', { name: /ordenação:/i }).click();
    await page.getByRole('menuitemradio', { name: label }).click();
  } else {
    await page.getByRole('button', { name: label }).click();
  }
}

/**
 * Jornada de relevância (#261, revista na #621): padrão é mais
 * recentes. Na Relevância, o post engajado sobe acima do mais novo
 * sem engajamento — para quem ainda não interagiu com ele. Para
 * quem já reagiu/comentou, o fator pessoal da #621 empurra o post
 * para baixo (já interagido não fica reaparecendo). Voltar a
 * recentes restaura a ordem cronológica.
 */
test.describe('ordenação do feed', () => {
  test('relevância sobe post engajado e recentes restaura @smoke', async ({
    page,
  }, testInfo) => {
    const author = await createConfirmedUser('autor');
    const visitor = await createConfirmedUser('visitante');
    const engagedTitle = `Post engajado ${author.username}`;
    const engagedId = await createPostViaApi(author, {
      title: engagedTitle,
      content: 'Post que recebe reação e comentário.',
    });
    const newestTitle = `Post novo ${visitor.username}`;
    await createPostViaApi(visitor, {
      title: newestTitle,
      content: 'Post mais novo, sem engajamento.',
    });

    // Visitante reage e comenta no post do autor via API.
    const react = await fetch(`${API_URL}/posts/${engagedId}/reactions/me`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: visitor.cookieHeader,
      },
      body: JSON.stringify({ type: 'LIKE' }),
    });
    expect(react.ok).toBeTruthy();
    const comment = await fetch(`${API_URL}/posts/${engagedId}/comments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: visitor.cookieHeader,
      },
      body: JSON.stringify({ content: 'Comentário para relevância' }),
    });
    expect(comment.ok).toBeTruthy();

    await applySession(page, visitor);
    await page.goto('/feed?scope=general&sort=recent');
    const titles = page.locator('article h2, article h3');
    await expect(page.getByText(newestTitle)).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText(engagedTitle)).toBeVisible({
      timeout: 20_000,
    });
    // Mais recentes: o novo vem antes do engajado.
    const recentOrder = await titles.allTextContents();
    expect(recentOrder.indexOf(newestTitle)).toBeLessThan(
      recentOrder.indexOf(engagedTitle),
    );

    // Relevância para quem interagiu: o post já interagido é
    // empurrado para baixo pelo fator pessoal (#621).
    await selectSort(page, testInfo, 'Relevância');
    await expect(page).toHaveURL(/sort=relevant/);
    await expect
      .poll(
        async () => {
          const order = await titles.allTextContents();
          return order.indexOf(newestTitle) < order.indexOf(engagedTitle);
        },
        { timeout: 20_000 },
      )
      .toBe(true);

    // Para um terceiro leitor, que nunca interagiu, o engajamento
    // sobe o post acima do mais novo.
    const reader = await createConfirmedUser('leitor');
    await applySession(page, reader);
    await page.goto('/feed?scope=general&sort=relevant');
    await expect(page.getByText(engagedTitle)).toBeVisible({
      timeout: 20_000,
    });
    await expect
      .poll(
        async () => {
          const order = await titles.allTextContents();
          return order.indexOf(engagedTitle) < order.indexOf(newestTitle);
        },
        { timeout: 20_000 },
      )
      .toBe(true);

    await selectSort(page, testInfo, 'Mais recentes');
    await expect(page).not.toHaveURL(/sort=relevant/);
    await expect
      .poll(
        async () => {
          const order = await titles.allTextContents();
          return order.indexOf(newestTitle) < order.indexOf(engagedTitle);
        },
        { timeout: 20_000 },
      )
      .toBe(true);
  });
});
