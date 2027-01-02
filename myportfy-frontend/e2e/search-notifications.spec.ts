import { test, expect, type Locator, type Page } from '@playwright/test';
import {
  API_URL,
  addPhotoToPost,
  applySession,
  createConfirmedUser,
  createPostViaApi,
  ensurePortfolioViaApi,
} from './helpers';

/**
 * Escopo do post aberto. No PC é o diálogo do detalhe (#1109);
 * no celular (até 820px) o post aberto é uma PÁGINA (#1156):
 * não há papel de diálogo e quem contém o detalhe é a casca da
 * página — a div direta do body que abriga a barra "Publicação"
 * (o botão Voltar mora nela desde a primeira pintura).
 */
function detailScope(page: Page): Locator {
  const viewport = page.viewportSize();
  if (viewport && viewport.width <= 820) {
    return page.locator('body > div:not(#root)', {
      has: page.getByRole('button', { name: 'Voltar' }),
    });
  }
  return page.getByRole('dialog', { name: /publicação/i });
}

test.describe('busca e notificações', () => {
  test('busca encontra usuário, publicação e portfólio @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('busca');
    const term = `termo${author.username}`;
    await createPostViaApi(author, {
      title: `Achado ${term}`,
      content: `Conteúdo pesquisável ${term}`,
    });
    await ensurePortfolioViaApi(author);
    await applySession(page, author);

    await page.goto(`/busca?q=${encodeURIComponent(term)}`);
    await expect(page.getByText(`Achado ${term}`)).toBeVisible();

    // #837: na aba Tudo cada seção é uma chamada por tipo e pinta
    // sozinha — usuário, portfólio e postagem aparecem cada um na
    // sua seção.
    await page.goto(`/busca?q=${encodeURIComponent(author.username)}`);
    await expect(
      page
        .getByRole('region', { name: /usuários/i })
        .getByText(`@${author.username}`),
    ).toBeVisible();
    await expect(
      page
        .getByRole('region', { name: /portfólios/i })
        .getByText(`@${author.username}`),
    ).toBeVisible();
    await expect(
      page
        .getByRole('region', { name: /postagens/i })
        .getByText(`Achado ${term}`),
    ).toBeVisible();

    await page.goto(
      `/busca?q=${encodeURIComponent(author.username)}&type=users`,
    );
    await expect(page.getByText(`@${author.username}`).first()).toBeVisible();

    await page.goto(
      `/busca?q=${encodeURIComponent(author.username)}&type=portfolios`,
    );
    await expect(
      page
        .getByRole('region', { name: /portfólios/i })
        .getByText(`@${author.username}`),
    ).toBeVisible();
  });

  // #839: o termo mínimo é 3 caracteres — com 2, a tela mostra a
  // ajuda e nenhuma busca acontece (nem a postagem que o prefixo
  // casaria aparece); com o termo completo, a busca encontra.
  test('busca com termo de 2 letras não busca e mostra a ajuda', async ({
    page,
  }) => {
    const author = await createConfirmedUser('buscacurta');
    const term = `curto${author.username}`;
    await createPostViaApi(author, {
      title: `Achado ${term}`,
      content: `Conteúdo pesquisável ${term}`,
    });
    await applySession(page, author);

    await page.goto(`/busca?q=${term.slice(0, 2)}`);
    await expect(
      page.getByText('Digite pelo menos 3 letras para buscar.'),
    ).toBeVisible();
    await expect(page.getByText(`Achado ${term}`)).toHaveCount(0);

    const main = page.getByRole('main');
    await main
      .getByRole('searchbox', {
        name: 'Buscar usuários, postagens e portfólios',
      })
      .fill(term);
    await main.getByRole('button', { name: 'Buscar' }).click();
    await expect(page.getByText(`Achado ${term}`)).toBeVisible();
  });

  // #837: o "ver mais" busca a próxima página só da seção clicada e
  // acrescenta os resultados aos que já estão na tela.
  test('busca pagina a seção de postagens pelo "ver mais"', async ({
    page,
  }) => {
    const author = await createConfirmedUser('buscapagina');
    const term = `lote${author.username}`;
    for (let i = 1; i <= 11; i += 1) {
      const suffix = `p${String(i).padStart(2, '0')}`;
      await createPostViaApi(author, {
        title: `Lote ${term} ${suffix}`,
        content: `Conteúdo do lote ${term}`,
      });
    }
    await applySession(page, author);

    await page.goto(`/busca?q=${encodeURIComponent(term)}`);
    const posts = page.getByRole('region', { name: /postagens/i });
    // Página de 5 (#1142), da mais recente para a mais antiga: a
    // primeira criada só aparece na terceira página.
    await expect(posts.getByText(`Lote ${term} p11`)).toBeVisible();
    await expect(posts.getByText(`Lote ${term} p01`)).toHaveCount(0);

    await posts.getByRole('button', { name: /ver mais/i }).click();
    await expect(posts.getByText(`Lote ${term} p06`)).toBeVisible();
    await expect(posts.getByText(`Lote ${term} p01`)).toHaveCount(0);

    await posts.getByRole('button', { name: /ver mais/i }).click();
    await expect(posts.getByText(`Lote ${term} p01`)).toBeVisible();
    await expect(posts.getByText(`Lote ${term} p11`)).toBeVisible();
  });

  // #1141: a postagem da busca é o componente do feed, não um
  // cartão simplificado: a foto aparece na seção, reagir e abrir
  // comentários funcionam na própria busca e abrir a publicação
  // mostra o mesmo detalhe do feed.
  test('busca mostra a postagem com o componente do feed: reagir, comentar e abrir', async ({
    page,
  }) => {
    const author = await createConfirmedUser('buscafeed');
    const visitor = await createConfirmedUser('buscavisita');
    const term = `feed${author.username}`;
    const id = await createPostViaApi(author, {
      title: `Componente ${term}`,
      content: `Postagem renderizada pelo componente do feed ${term}`,
    });
    // Com foto: a moldura da foto aparece na busca (o cartão
    // antigo não tinha foto) e o post abre também no PC (#1109).
    await addPhotoToPost(author, id);
    await applySession(page, visitor);

    await page.goto(`/busca?q=${encodeURIComponent(term)}&type=posts`);
    const posts = page.getByRole('region', { name: /postagens/i });
    await expect(posts.getByText(`Componente ${term}`)).toBeVisible();
    // Avatar do autor + foto da publicação: o cartão antigo só
    // tinha o avatar.
    await expect(posts.locator('img')).toHaveCount(2);

    // Reagir a partir da busca, como no feed.
    const react = posts.getByRole('button', {
      name: /reagir à publicação/i,
    });
    await react.click();
    await expect(react).toHaveAttribute('aria-pressed', 'true');
    await expect(react).toHaveAttribute('aria-label', /remover reação/i);

    // Abrir os comentários a partir da busca mostra o campo de
    // comentar do próprio cartão.
    await posts.getByRole('button', { name: /comentários/i }).click();
    await expect(posts.getByLabel(/novo comentário/i)).toBeVisible();

    // Abrir a publicação a partir da busca abre o detalhe.
    await posts.getByText(`Componente ${term}`).click();
    const dialog = detailScope(page);
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByText(`Postagem renderizada pelo componente do feed ${term}`),
    ).toBeVisible();
  });

  // #1144: filtros e ordenação por data da busca — ordenar por
  // "Mais antigos" inverte a ordem das postagens, "Somente com
  // foto" some com o post sem foto e "Somente com portfólio"
  // some com o usuário sem portfólio. Tudo no servidor: a tela
  // refaz a busca a cada filtro aplicado. #1160: os controles
  // moram na folha que o botão Filtros abre e só valem depois
  // do Aplicar; o filtro aplicado aparece como chip removível.
  test('busca filtra por foto e portfólio e ordena por data', async ({
    page,
  }) => {
    const author = await createConfirmedUser('buscafiltro');
    const semPortfolio = await createConfirmedUser('buscafiltro');
    const visitor = await createConfirmedUser('buscavisita');
    const term = `filtro${author.username}`;
    await createPostViaApi(author, {
      title: `Filtro ${term} antigo`,
      content: `Postagem antiga do filtro ${term}`,
    });
    const novoId = await createPostViaApi(author, {
      title: `Filtro ${term} novo`,
      content: `Postagem nova do filtro ${term}`,
    });
    await addPhotoToPost(author, novoId);
    // Só o autor tem portfólio; o outro usuário de mesmo nome não.
    await ensurePortfolioViaApi(author);
    await applySession(page, visitor);

    // Postagens: no padrão (relevância) o mais novo vem primeiro;
    // em "Mais antigos" a ordem inverte.
    await page.goto(`/busca?q=${encodeURIComponent(term)}&type=posts`);
    const posts = page.getByRole('region', { name: /postagens/i });
    const antigo = posts.getByText(`Filtro ${term} antigo`);
    const novo = posts.getByText(`Filtro ${term} novo`);
    await expect(novo).toBeVisible();
    await expect(antigo).toBeVisible();
    expect((await novo.boundingBox())?.y).toBeLessThan(
      (await antigo.boundingBox())?.y ?? 0,
    );

    const sheet = page.getByRole('dialog', { name: 'Filtros da busca' });
    await page.getByRole('button', { name: /^filtros/i }).click();
    await sheet.getByRole('button', { name: 'Mais antigos' }).click();
    await sheet.getByRole('button', { name: 'Aplicar' }).click();
    await expect(sheet).toBeHidden();
    await expect
      .poll(async () => (await antigo.boundingBox())?.y ?? 0)
      .toBeLessThan((await novo.boundingBox())?.y ?? 0);
    // O filtro aplicado vira chip removível na linha de filtros.
    await expect(
      page.getByRole('button', { name: 'Remover filtro Mais antigos' }),
    ).toBeVisible();

    // "Somente com foto": o post antigo (sem foto) some da seção.
    await page.getByRole('button', { name: /^filtros/i }).click();
    await sheet.getByRole('switch', { name: 'Somente com foto' }).click();
    await sheet.getByRole('button', { name: 'Aplicar' }).click();
    await expect(antigo).toHaveCount(0);
    await expect(novo).toBeVisible();

    // Usuários de mesmo nome: "Somente com portfólio" deixa só o
    // autor, que tem portfólio.
    await page.goto(`/busca?q=buscafiltro&type=users`);
    const users = page.getByRole('region', { name: /usuários/i });
    await expect(users.getByText(`@${author.username}`)).toBeVisible();
    await expect(users.getByText(`@${semPortfolio.username}`)).toBeVisible();

    await page.getByRole('button', { name: /^filtros/i }).click();
    await sheet.getByRole('switch', { name: 'Somente com portfólio' }).click();
    await sheet.getByRole('button', { name: 'Aplicar' }).click();
    await expect(users.getByText(`@${semPortfolio.username}`)).toHaveCount(0);
    await expect(users.getByText(`@${author.username}`)).toBeVisible();
  });

  // #1160: no redesenho da busca, o texto do campo nunca corre
  // para baixo dos botões internos: x e lupa ficam dentro da
  // pílula, na ponta direita, depois do fim do texto, e o que
  // não cabe corta com reticências de verdade (text-overflow),
  // nunca com a letra cortada no meio. Na navbar, o placeholder
  // é a frase completa e a lupa-botão fica ancorada na ponta
  // direita com margem pequena da borda do campo.
  test('busca redesenhada: texto corta com reticências antes dos botões @smoke', async ({
    page,
  }) => {
    const user = await createConfirmedUser('buscageo');
    await applySession(page, user);
    await page.goto('/busca');

    const main = page.getByRole('main');
    const input = main.getByRole('searchbox', {
      name: 'Buscar usuários, postagens e portfólios',
    });
    await input.fill('termo bem comprido '.repeat(12).trim());
    const overflow = await input.evaluate((el) => {
      const field = el as HTMLInputElement;
      return {
        scrollWidth: field.scrollWidth,
        clientWidth: field.clientWidth,
        textOverflow: getComputedStyle(field).textOverflow,
      };
    });
    expect(overflow.textOverflow).toBe('ellipsis');
    expect(overflow.scrollWidth).toBeGreaterThan(overflow.clientWidth);

    const formBox = await main.getByRole('search').boundingBox();
    const inputBox = await input.boundingBox();
    const clearBox = await main
      .getByRole('button', { name: 'Limpar busca' })
      .boundingBox();
    const searchButtonBox = await main
      .getByRole('button', { name: 'Buscar' })
      .boundingBox();
    expect(formBox).not.toBeNull();
    expect(inputBox).not.toBeNull();
    expect(clearBox).not.toBeNull();
    expect(searchButtonBox).not.toBeNull();
    // Ordem na pílula: texto, x, lupa — cada um depois do outro,
    // sem sobreposição, e a lupa termina dentro do campo.
    expect(clearBox!.x).toBeGreaterThanOrEqual(
      inputBox!.x + inputBox!.width - 1,
    );
    expect(searchButtonBox!.x).toBeGreaterThanOrEqual(
      clearBox!.x + clearBox!.width - 1,
    );
    expect(searchButtonBox!.x + searchButtonBox!.width).toBeLessThanOrEqual(
      formBox!.x + formBox!.width,
    );

    // Navbar: frase completa no placeholder e lupa-botão na
    // ponta direita, com margem pequena e uniforme da borda.
    const banner = page.getByRole('banner');
    const navInput = banner.getByRole('searchbox', {
      name: /buscar usuários, postagens e portfólios/i,
    });
    await expect(navInput).toHaveAttribute(
      'placeholder',
      'Buscar usuários, postagens e portfólios',
    );
    const navFormBox = await banner.getByRole('search').boundingBox();
    const navButtonBox = await banner
      .getByRole('button', { name: 'Buscar' })
      .boundingBox();
    expect(navFormBox).not.toBeNull();
    expect(navButtonBox).not.toBeNull();
    const rightGap =
      navFormBox!.x +
      navFormBox!.width -
      (navButtonBox!.x + navButtonBox!.width);
    expect(rightGap).toBeGreaterThanOrEqual(3);
    expect(rightGap).toBeLessThanOrEqual(10);
    // O botão é menor que a altura do campo: não encosta nem
    // em cima nem embaixo.
    expect(navButtonBox!.height).toBeLessThan(navFormBox!.height);
  });

  // Regressão da #187 — coberto por este teste (auditoria #734).
  test('notificação de comentário abre o post pelo deep link @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('notificado');
    const visitor = await createConfirmedUser('comentarista');
    const title = `Notificar ${author.username}`;
    const id = await createPostViaApi(author, {
      title,
      content: 'Publicação que recebe comentário de outra pessoa.',
    });
    // Com foto para o detalhe (e o deep link da notificação)
    // abrir também no PC (#1109: post sem foto não abre no
    // desktop; o link cairia no feed, sem o comentário).
    await addPhotoToPost(author, id);
    // O link real da interface usa o identificador público (UUID).
    const detail = await fetch(`${API_URL}/posts/${id}`, {
      headers: { Cookie: author.cookieHeader },
    });
    const { publicId } = (await detail.json()) as { publicId: string };
    expect(publicId).toBeTruthy();

    // Visitante comenta pela tela.
    await applySession(page, visitor);
    await page.goto(`/post/${id}`);
    const dialog = detailScope(page);
    await dialog
      .getByLabel(/novo comentário/i)
      .fill('Comentário que gera notificação');
    await dialog.getByRole('button', { name: /^comentar$/i }).click();
    await expect(
      dialog.getByText('Comentário que gera notificação'),
    ).toBeVisible();

    // Autor abre o sino e clica na notificação: cai no post/comentário.
    await applySession(page, author);
    await page.goto('/feed?notifications=1');
    const bell = page.getByRole('button', { name: /notificações/i }).first();
    await expect(bell).toBeVisible();
    const menu = page.getByRole('menu', { name: /notificações/i });
    if (!(await menu.isVisible().catch(() => false))) {
      await bell.click();
    }
    await menu
      .getByRole('button', {
        name: new RegExp(`comentou na sua publicação.*${title}`, 'i'),
      })
      .click();
    // Deep link com o publicId do post e o publicId do comentário
    // (#571) — nunca a home, nunca id sequencial.
    await expect(page).toHaveURL(
      new RegExp(
        `/post/${publicId}\\?comment=[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}`,
      ),
    );
    // O detalhe do post abre pelo deep link já mostrando o
    // comentário da notificação (#607: a lista de comentários lê
    // o contrato plano da #606).
    const openedDialog = detailScope(page);
    await expect(openedDialog).toBeVisible();
    await expect(
      openedDialog.getByText('Comentário que gera notificação'),
    ).toBeVisible();
  });

  // Regressão da #1155: a notificação de seguir renderizava
  // quebrada no painel — o sufixo sozinho numa linha e o nome
  // colado no tempo ("FysHá 15 horas") — porque o tempo era um
  // bloco dentro do botão inline da ação. Nome e sufixo começam
  // na mesma linha e o tempo fica embaixo da frase.
  test('notificação de seguir: nome e texto na mesma linha e tempo embaixo @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('seguidoralvo');
    const follower = await createConfirmedUser('seguidor');
    await ensurePortfolioViaApi(author);

    // Seguidor segue o autor pelo perfil público; a notificação
    // nasce quando o lote do seguir confirma no servidor (#792).
    await applySession(page, follower);
    await page.goto(`/u/${author.username}`);
    const profileHeader = page.getByLabel(`Perfil de ${author.fullName}`);
    const followed = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.endsWith('/users/follows/batch') &&
        response.request().method() === 'POST',
      { timeout: 30_000 },
    );
    await profileHeader.getByRole('button', { name: /^Seguir / }).click();
    expect((await followed).status()).toBe(200);

    // Autor abre o painel: a frase do item está íntegra.
    await applySession(page, author);
    await page.goto('/feed?notifications=1');
    const bell = page.getByRole('button', { name: /notificações/i }).first();
    await expect(bell).toBeVisible();
    const menu = page.getByRole('menu', { name: /notificações/i });
    if (!(await menu.isVisible().catch(() => false))) {
      await bell.click();
    }
    const nameLink = menu.getByRole('link', {
      name: `Ver perfil de @${follower.username}`,
    });
    const action = menu.getByRole('button', {
      name: /começou a seguir você/i,
    });
    await expect(nameLink).toBeVisible();
    await expect(action).toBeVisible();
    const time = menu.locator('small');
    await expect(time).toHaveCount(1);

    const nameBox = await nameLink.boundingBox();
    const actionBox = await action.boundingBox();
    const timeBox = await time.boundingBox();
    expect(nameBox).not.toBeNull();
    expect(actionBox).not.toBeNull();
    expect(timeBox).not.toBeNull();
    // Nome e sufixo começam na mesma linha da frase.
    expect(
      Math.abs((nameBox?.y ?? 0) - (actionBox?.y ?? 0)),
    ).toBeLessThanOrEqual(4);
    // O tempo fica embaixo da linha do nome, nunca colado nela.
    expect(timeBox?.y ?? 0).toBeGreaterThanOrEqual(
      (nameBox?.y ?? 0) + (nameBox?.height ?? 0) - 2,
    );
  });

  test('notificação de resposta abre o fio já expandido no comentário alvo @smoke', async ({
    page,
  }, testInfo) => {
    const author = await createConfirmedUser('respondido');
    const visitor = await createConfirmedUser('respondente');
    const title = `Responder ${author.username}`;
    const id = await createPostViaApi(author, {
      title,
      content: 'Publicação que recebe resposta em comentário.',
    });
    // Com foto, pelo mesmo motivo do teste acima (#1109).
    await addPhotoToPost(author, id);
    const detail = await fetch(`${API_URL}/posts/${id}`, {
      headers: { Cookie: author.cookieHeader },
    });
    const { publicId } = (await detail.json()) as { publicId: string };
    expect(publicId).toBeTruthy();

    // Visitante comenta pela tela: é o comentário que será respondido.
    await applySession(page, visitor);
    await page.goto(`/post/${id}`);
    const dialog = detailScope(page);
    await dialog
      .getByLabel(/novo comentário/i)
      .fill('Comentário que recebe resposta');
    await dialog.getByRole('button', { name: /^comentar$/i }).click();
    await expect(
      dialog.getByText('Comentário que recebe resposta'),
    ).toBeVisible();

    // Autor responde ao comentário pela tela: a resposta gera a
    // notificação de resposta para o visitante.
    await applySession(page, author);
    await page.goto(`/post/${id}`);
    const authorDialog = detailScope(page);
    await authorDialog
      .getByRole('button', { name: /^responder$/i })
      .first()
      .click();
    // No celular a resposta é escrita no composer principal (#693);
    // no desktop, no campo que abre dentro do comentário.
    await (
      testInfo.project.name === 'mobile-chromium'
        ? authorDialog.getByLabel('Nova resposta')
        : authorDialog.getByLabel(/responder comentário/i)
    ).fill('Resposta que gera notificação');
    const replyPosted = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname.endsWith(`/posts/${id}/comments`) &&
        response.request().method() === 'POST',
      { timeout: 20_000 },
    );
    await authorDialog
      .getByRole('button', { name: /^responder$/i })
      .last()
      .click();
    expect((await replyPosted).status()).toBe(201);

    // Visitante clica na notificação de resposta: cai no post com
    // ?comment= apontando para a RESPOSTA, não para a raiz.
    await applySession(page, visitor);
    await page.goto('/feed?notifications=1');
    const bell = page.getByRole('button', { name: /notificações/i }).first();
    await expect(bell).toBeVisible();
    const menu = page.getByRole('menu', { name: /notificações/i });
    if (!(await menu.isVisible().catch(() => false))) {
      await bell.click();
    }
    await menu
      .getByRole('button', {
        name: new RegExp(`respondeu seu comentário.*${title}`, 'i'),
      })
      .click();
    await expect(page).toHaveURL(
      new RegExp(
        `/post/${publicId}\\?comment=[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}`,
      ),
    );
    const commentId = new URL(page.url()).searchParams.get('comment');
    expect(commentId).toBeTruthy();

    // #650: o fio abre sozinho — a resposta está visível sem clicar
    // no "(N)", rolada para a vista e destacada.
    const openedDialog = detailScope(page);
    await expect(openedDialog).toBeVisible();
    await expect(
      openedDialog.getByText('Resposta que gera notificação'),
    ).toBeVisible({ timeout: 20_000 });
    // Fio aberto sozinho: a resposta está visível sem clique, sob o
    // controle único "Responder (N)" (#730).
    await expect(
      openedDialog.getByRole('button', { name: 'Responder (1)' }),
    ).toHaveCount(1);
    const replyItem = openedDialog.locator(`[data-comment-id="${commentId}"]`);
    await expect(replyItem).toBeInViewport();
    await expect(replyItem).toHaveCSS('background-color', 'rgb(228, 251, 241)');
  });
});
