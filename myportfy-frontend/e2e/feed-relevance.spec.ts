import { test, expect, type Page, type TestInfo } from '@playwright/test';
import {
  API_URL,
  applySession,
  createConfirmedUser,
  createPostViaApi,
  type E2eUser,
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
 * Títulos na ordem que o servidor devolve para aquele leitor. A
 * ordem pessoal é decisão do back; lê-la da API é determinístico,
 * enquanto o DOM do feed virtualizado (#627) só monta a janela
 * visível — post fora da janela não está no DOM para comparar.
 */
async function feedTitles(
  user: E2eUser,
  sort: 'relevant' | 'recent',
): Promise<string[]> {
  const response = await fetch(`${API_URL}/posts?sort=${sort}&size=50`, {
    headers: { Cookie: user.cookieHeader },
  });
  expect(response.ok).toBeTruthy();
  const body = (await response.json()) as {
    content: { title: string }[];
  };
  return body.content.map((post) => post.title);
}

/**
 * Jornada de relevância (#261, revista na #621 e na #731): padrão
 * é mais recentes. Na Relevância, o post engajado sobe acima do
 * mais novo sem engajamento — inclusive para quem interagiu com
 * ele: interação é interesse (#731), o fator pessoal de quem
 * reagiu/comentou é ×0.8 e a profundidade do gesto (reagiu 3 +
 * comentou 4) mantém o post na frente. Voltar a recentes restaura
 * a ordem cronológica.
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
    const react = await fetch(`${API_URL}/posts/reactions/batch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: visitor.cookieHeader,
      },
      body: JSON.stringify({
        items: [
          {
            target: 'POST',
            id: engagedId,
            type: '\u2764\uFE0F',
            at: Date.now(),
          },
        ],
      }),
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
    await expect(page.getByText(newestTitle)).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText(engagedTitle)).toBeVisible({
      timeout: 20_000,
    });
    // Mais recentes: o novo vem antes do engajado.
    const recentOrder = await feedTitles(visitor, 'recent');
    expect(recentOrder.indexOf(newestTitle)).toBeLessThan(
      recentOrder.indexOf(engagedTitle),
    );

    // Relevância para quem interagiu: o engajado continua acima
    // do mais novo (#731) — e a tela acompanha a troca de ordem.
    await selectSort(page, testInfo, 'Relevância');
    await expect(page).toHaveURL(/sort=relevant/);
    await expect(page.getByText(engagedTitle)).toBeVisible({
      timeout: 20_000,
    });
    const visitorOrder = await feedTitles(visitor, 'relevant');
    expect(visitorOrder.indexOf(engagedTitle)).toBeLessThan(
      visitorOrder.indexOf(newestTitle),
    );

    // Para um terceiro leitor, que nunca interagiu, o engajamento
    // também sobe o post acima do mais novo.
    const reader = await createConfirmedUser('leitor');
    const readerOrder = await feedTitles(reader, 'relevant');
    expect(readerOrder.indexOf(engagedTitle)).toBeLessThan(
      readerOrder.indexOf(newestTitle),
    );
    await applySession(page, reader);
    await page.goto('/feed?scope=general&sort=relevant');
    await expect(page.getByText(engagedTitle)).toBeVisible({
      timeout: 20_000,
    });

    // Voltar a recentes restaura a ordem cronológica.
    await selectSort(page, testInfo, 'Mais recentes');
    await expect(page).not.toHaveURL(/sort=relevant/);
    const restoredOrder = await feedTitles(reader, 'recent');
    expect(restoredOrder.indexOf(newestTitle)).toBeLessThan(
      restoredOrder.indexOf(engagedTitle),
    );
  });
});
