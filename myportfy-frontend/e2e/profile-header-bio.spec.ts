import { expect, test } from '@playwright/test';

import { API_URL, applySession, createConfirmedUser } from './helpers';

/**
 * Cabeçalho do perfil e bio (#1045): contadores ao lado da foto com
 * nome/@/bio embaixo em largura cheia; próprio perfil sem a linha
 * de ações duplicada; bio em textarea de 255 caracteres com até 3
 * quebras e 1 linha em branco, exibida com as quebras e cortada em
 * 3 linhas com "…" e "Ver mais" em negrito inline.
 */
const BIO_COMPLETA =
  'Desenvolvedora front-end com foco em acessibilidade e design systems.\n\n' +
  'Atualmente trabalho com React e TypeScript em produtos públicos.\n' +
  'Nas horas vagas, fotografo a cidade e estudo tipografia editorial.';

async function updateBioViaApi(
  user: Awaited<ReturnType<typeof createConfirmedUser>>,
  biography: string,
): Promise<void> {
  const response = await fetch(`${API_URL}/users/me`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Cookie: user.cookieHeader,
    },
    body: JSON.stringify({ fullName: user.fullName, biography }),
  });
  if (!response.ok) {
    throw new Error(
      `PUT /users/me (bio) falhou: ${response.status} ${await response.text()}`,
    );
  }
}

test.describe('cabeçalho do perfil e bio (#1045)', () => {
  test('terceiro: contadores ao lado da foto, ações presentes e bio cortada com Ver mais @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('autora');
    const visitor = await createConfirmedUser('visitante');
    // Bio de 4 linhas e mais de 160 caracteres: só entra com o
    // limite novo de 255 (a API recusaria no teto antigo).
    expect(BIO_COMPLETA.length).toBeGreaterThan(160);
    await updateBioViaApi(author, BIO_COMPLETA);

    await applySession(page, visitor);
    await page.goto(`/u/${author.username}`);
    const header = page.getByLabel(`Perfil de ${author.fullName}`);
    await expect(
      header.getByRole('heading', { name: author.fullName }),
    ).toBeVisible({ timeout: 20_000 });

    // Contadores ao lado da foto, os três na mesma linha, e o nome
    // embaixo da linha da foto.
    const avatarBox = await header.locator('img').first().boundingBox();
    const counters = [
      header.getByRole('button', { name: /ver seguidores de/i }),
      header.getByRole('button', { name: /ver quem .* segue/i }),
      header.getByRole('button', { name: /ver publicações de/i }),
    ];
    const counterBoxes = [];
    for (const counter of counters) {
      await expect(counter).toBeVisible();
      counterBoxes.push(await counter.boundingBox());
    }
    expect(avatarBox).not.toBeNull();
    for (const box of counterBoxes) {
      expect(box).not.toBeNull();
      // À direita da foto, com sobreposição vertical com ela.
      expect(box!.x).toBeGreaterThanOrEqual(
        avatarBox!.x + avatarBox!.width - 2,
      );
      expect(box!.y).toBeLessThan(avatarBox!.y + avatarBox!.height);
      expect(box!.y + box!.height).toBeGreaterThan(avatarBox!.y);
      // Os três na mesma linha.
      expect(Math.abs(box!.y - counterBoxes[0]!.y)).toBeLessThan(8);
    }
    const nameBox = await header
      .getByRole('heading', { name: author.fullName })
      .boundingBox();
    expect(nameBox!.y).toBeGreaterThanOrEqual(
      avatarBox!.y + avatarBox!.height - 2,
    );

    // Perfil de terceiros mantém Seguir e Ver portfólio.
    await expect(
      header.getByRole('button', { name: /^seguir /i }),
    ).toBeVisible();
    await expect(
      header.getByRole('link', { name: 'Ver portfólio' }),
    ).toBeVisible();

    // Bio de 4 linhas: cortada com "Ver mais"; a última linha só
    // aparece depois de expandir, e aí o "Ver mais" some.
    await expect(
      header.getByRole('button', { name: 'Ver mais' }),
    ).toBeVisible();
    await expect(header.getByText(/tipografia editorial/)).toHaveCount(0);
    await header.getByRole('button', { name: 'Ver mais' }).click();
    await expect(header.getByText(/tipografia editorial/)).toBeVisible();
    await expect(header.getByRole('button', { name: 'Ver mais' })).toHaveCount(
      0,
    );
  });

  test('próprio perfil: sem ações duplicadas e bio editada em textarea persiste', async ({
    page,
  }) => {
    const me = await createConfirmedUser('dona');
    await applySession(page, me);
    await page.goto(`/u/${me.username}`);
    const header = page.getByLabel(`Perfil de ${me.fullName}`);
    await expect(
      header.getByRole('heading', { name: me.fullName }),
    ).toBeVisible({ timeout: 20_000 });

    // O cabeçalho do próprio perfil não repete as abas.
    await expect(
      header.getByRole('link', { name: 'Editar perfil' }),
    ).toHaveCount(0);
    await expect(
      header.getByRole('link', { name: 'Configurações' }),
    ).toHaveCount(0);
    await expect(
      header.getByRole('link', { name: 'Editar portfólio' }),
    ).toHaveCount(0);

    // Editar perfil: a bio é textarea e aceita quebras com 1 linha
    // em branco; passar dos tetos segura o último valor válido.
    await page.getByRole('tab', { name: 'Editar perfil' }).click();
    const bioField = page.getByLabel('Biografia');
    await expect(bioField).toBeVisible();
    expect(await bioField.evaluate((el) => el.tagName)).toBe('TEXTAREA');

    // 2 quebras = 3 linhas exibidas (com a em branco): salva e
    // aparece inteira no cabeçalho, sem corte.
    const valida = 'Primeira linha da bio\n\nSegunda linha da bio';
    await bioField.fill(valida);
    await expect(bioField).toHaveValue(valida);
    await bioField.fill('um\ndois\ntrês\nquatro\ncinco');
    await expect(bioField).toHaveValue(valida);

    await bioField.fill(valida);
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.getByText('Perfil atualizado com sucesso!')).toBeVisible({
      timeout: 20_000,
    });

    // Round-trip: a bio salva aparece com as quebras na aba
    // Publicações e continua lá depois de recarregar a página.
    await page.getByRole('tab', { name: 'Publicações' }).click();
    await expect(header.getByText(/Segunda linha da bio/)).toBeVisible();
    await page.reload();
    await expect(
      page
        .getByLabel(`Perfil de ${me.fullName}`)
        .getByText(/Segunda linha da bio/),
    ).toBeVisible({ timeout: 20_000 });
  });
});
