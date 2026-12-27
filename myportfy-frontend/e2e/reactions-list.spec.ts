import { expect, test } from '@playwright/test';

import { API_URL, createConfirmedUser, createPostViaApi } from './helpers';

/**
 * Quem reagiu contra a API real (stack Postgres, sem mock de rota).
 * A abertura SEM filtro é a regressão do 500 do Postgres (#892): o parâmetro
 * do filtro ia nulo e sem tipo na consulta, e o banco recusava
 * ("could not determine data type of parameter") — o H2 dos testes de
 * integração aceita, então só esta spec, na stack de verdade, pega.
 */
const FIRE = '\uD83D\uDD25';

test.describe('quem reagiu (API real)', () => {
  test('lista sem filtro e filtrada por emoji respondem 200 com grupos @smoke', async () => {
    const author = await createConfirmedUser('autor');
    const reactor = await createConfirmedUser('reagente');
    const postId = await createPostViaApi(author, {
      title: `Post quem reagiu ${author.username}`,
      content: 'Post para a lista de reações.',
    });

    const react = await fetch(`${API_URL}/posts/reactions/batch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: reactor.cookieHeader,
      },
      body: JSON.stringify({
        items: [{ target: 'POST', id: postId, type: FIRE, at: Date.now() }],
      }),
    });
    expect(react.ok).toBeTruthy();

    const list = await fetch(`${API_URL}/posts/${postId}/reactions`, {
      headers: { Cookie: reactor.cookieHeader },
    });
    expect(list.status).toBe(200);
    const body = (await list.json()) as {
      total: number;
      groups: { emoji: string; count: number }[];
      items: { emoji: string }[];
    };
    expect(body.total).toBe(1);
    expect(body.groups).toEqual([{ emoji: FIRE, count: 1 }]);
    expect(body.items).toHaveLength(1);
    expect(body.items[0].emoji).toBe(FIRE);

    const filtered = await fetch(
      `${API_URL}/posts/${postId}/reactions?type=${encodeURIComponent(FIRE)}`,
      { headers: { Cookie: reactor.cookieHeader } },
    );
    expect(filtered.status).toBe(200);
    const filteredBody = (await filtered.json()) as {
      items: { emoji: string }[];
    };
    expect(filteredBody.items).toHaveLength(1);
  });
});
