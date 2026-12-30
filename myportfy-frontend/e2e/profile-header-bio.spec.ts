import { expect, test } from '@playwright/test';

import { API_URL, applySession, createConfirmedUser } from './helpers';

/**
 * Cabeçalho do perfil e bio (#1045): próprio perfil sem a linha
 * de ações duplicada; bio em textarea de 255 caracteres com até 3
 * quebras e 1 linha em branco, exibida com as quebras e cortada em
 * 3 linhas com "…" e "Ver mais" em negrito inline.
 *
 * Redesenho do cabeçalho (#1107): foto à esquerda e a coluna ao
 * lado com nome, @ e contadores em fontes menores; no perfil de
 * terceiros, Seguir/Ver portfólio à esquerda na própria linha e o
 * botão de opções no canto superior direito do cartão, sem
 * círculo. Regressão da #1045: no celular os contadores caíam
 * para baixo da foto; a jornada mobile abaixo fixa a geometria
 * em 360px para eles nunca mais saírem da linha da foto.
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

    // Nome e contadores na coluna ao lado da foto (#1107): à
    // direita dela, com sobreposição vertical, e os três
    // contadores na mesma linha.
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
    expect(nameBox).not.toBeNull();
    expect(nameBox!.x).toBeGreaterThanOrEqual(
      avatarBox!.x + avatarBox!.width - 2,
    );
    expect(nameBox!.y).toBeLessThan(avatarBox!.y + avatarBox!.height);

    // Perfil de terceiros mantém Seguir e Ver portfólio, à
    // esquerda na própria linha (#1107).
    const followButton = header.getByRole('button', { name: /^seguir /i });
    await expect(followButton).toBeVisible();
    await expect(
      header.getByRole('link', { name: 'Ver portfólio' }),
    ).toBeVisible();
    const headerBox = await header.boundingBox();
    const followBox = await followButton.boundingBox();
    expect(headerBox).not.toBeNull();
    expect(followBox).not.toBeNull();
    expect(followBox!.x - headerBox!.x).toBeLessThan(40);

    // Botão de opções no canto superior direito do cartão (#1107).
    const optionsButton = header.getByRole('button', {
      name: `Opções de ${author.fullName}`,
    });
    await expect(optionsButton).toBeVisible();
    const optionsBox = await optionsButton.boundingBox();
    expect(optionsBox).not.toBeNull();
    expect(
      headerBox!.x + headerBox!.width - (optionsBox!.x + optionsBox!.width),
    ).toBeLessThan(32);
    expect(optionsBox!.y - headerBox!.y).toBeLessThan(32);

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

  // Regressão #1107/#1045: em 360px os contadores ficavam largos
  // demais para a linha da foto e caíam para baixo dela. A coluna
  // ao lado da foto (nome, @, contadores) precisa caber inteira
  // na faixa da foto, sem overflow horizontal no cartão.
  test('celular 360px: nome e contadores ao lado da foto, opções no canto (#1107)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    const author = await createConfirmedUser('autora');
    const visitor = await createConfirmedUser('visitante');

    await applySession(page, visitor);
    await page.goto(`/u/${author.username}`);
    const header = page.getByLabel(`Perfil de ${author.fullName}`);
    await expect(
      header.getByRole('heading', { name: author.fullName }),
    ).toBeVisible({ timeout: 20_000 });

    const headerBox = await header.boundingBox();
    const avatarBox = await header.locator('img').first().boundingBox();
    expect(headerBox).not.toBeNull();
    expect(avatarBox).not.toBeNull();

    // Nome ao lado da foto, não embaixo dela.
    const nameBox = await header
      .getByRole('heading', { name: author.fullName })
      .boundingBox();
    expect(nameBox).not.toBeNull();
    expect(nameBox!.x).toBeGreaterThanOrEqual(
      avatarBox!.x + avatarBox!.width - 2,
    );
    expect(nameBox!.y).toBeLessThan(avatarBox!.y + avatarBox!.height);

    // Os três contadores na mesma linha, dentro da faixa vertical
    // da foto e sem estourar a largura do cartão.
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
    for (const box of counterBoxes) {
      expect(box).not.toBeNull();
      expect(box!.y).toBeLessThan(avatarBox!.y + avatarBox!.height);
      expect(box!.y + box!.height).toBeGreaterThan(avatarBox!.y);
      expect(Math.abs(box!.y - counterBoxes[0]!.y)).toBeLessThan(8);
      expect(box!.x + box!.width).toBeLessThanOrEqual(
        headerBox!.x + headerBox!.width + 1,
      );
    }

    // Opções no canto superior direito do cartão; Seguir e Ver
    // portfólio à esquerda.
    const optionsBox = await header
      .getByRole('button', { name: `Opções de ${author.fullName}` })
      .boundingBox();
    expect(optionsBox).not.toBeNull();
    expect(
      headerBox!.x + headerBox!.width - (optionsBox!.x + optionsBox!.width),
    ).toBeLessThan(28);
    expect(optionsBox!.y - headerBox!.y).toBeLessThan(28);

    const followBox = await header
      .getByRole('button', { name: /^seguir /i })
      .boundingBox();
    expect(followBox).not.toBeNull();
    expect(followBox!.x - headerBox!.x).toBeLessThan(32);
  });
});

test.describe('edição do perfil: gênero Outro (#1128)', () => {
  // Regressão #1128: o cadastro mostra o texto livre ao escolher
  // "Outro" (#589), mas a edição do perfil nunca renderizava o
  // campo; selecionar "Outro" no select não mostrava nada.
  test('selecionar Outro mostra o texto livre, salvar persiste e trocar de gênero esconde @smoke', async ({
    page,
  }) => {
    const me = await createConfirmedUser('outro');
    await applySession(page, me);
    await page.goto(`/u/${me.username}`);
    await expect(page.getByRole('heading', { name: me.fullName })).toBeVisible({
      timeout: 20_000,
    });

    await page.getByRole('tab', { name: 'Editar perfil' }).click();
    const genderField = page.getByLabel('Gênero');
    await expect(genderField).toBeVisible();
    const descriptionField = page.getByLabel('Como você se identifica?');
    await expect(descriptionField).toHaveCount(0);

    // Outro selecionado: o texto livre aparece logo abaixo.
    await genderField.selectOption('OTHER');
    await expect(descriptionField).toBeVisible();
    await descriptionField.fill('Não-binário');
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.getByText('Perfil atualizado com sucesso!')).toBeVisible({
      timeout: 20_000,
    });

    // Round-trip: recarregar e reabrir a edição traz o texto
    // gravado de volta no campo.
    await page.reload();
    await page.getByRole('tab', { name: 'Editar perfil' }).click();
    await expect(page.getByLabel('Como você se identifica?')).toHaveValue(
      'Não-binário',
    );

    // Trocar para outro gênero esconde o campo; salvar e recarregar
    // mantém o campo fora da tela (o back limpa o texto gravado).
    await page.getByLabel('Gênero').selectOption('FEMALE');
    await expect(page.getByLabel('Como você se identifica?')).toHaveCount(0);
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.getByText('Perfil atualizado com sucesso!')).toBeVisible({
      timeout: 20_000,
    });
    await page.reload();
    await page.getByRole('tab', { name: 'Editar perfil' }).click();
    await expect(page.getByLabel('Gênero')).toHaveValue('FEMALE');
    await expect(page.getByLabel('Como você se identifica?')).toHaveCount(0);
  });
});
