import {
  test,
  expect,
  request as pwRequest,
  type APIRequestContext,
  type Page,
} from '@playwright/test';

/**
 * Jornadas que não podem quebrar no ambiente publicado (#630).
 * Sem credenciais de smoke no ambiente, só as públicas rodam; as
 * autenticadas entram quando SMOKE_USERNAME/SMOKE_PASSWORD
 * existem (conta dedicada). No workflow agendado
 * (SMOKE_REQUIRE_AUTH=1), a ausência das credenciais é uma falha
 * explícita, nunca uma suíte pela metade em silêncio. O primeiro
 * acesso acorda a API do plano gratuito — os timeouts da config
 * já contam com isso.
 */

const username = process.env.SMOKE_USERNAME;
const password = process.env.SMOKE_PASSWORD;
const hasCredentials = Boolean(username && password);
const requireAuth = process.env.SMOKE_REQUIRE_AUTH === '1';
const baseURL =
  process.env.SMOKE_BASE_URL ?? 'https://dev-myportfy.netlify.app';

/**
 * Varredura da conta de smoke: apaga TODOS os posts dela com o
 * título da suíte, pela API. Roda no beforeAll (limpa o que uma
 * rodada morta no meio — cancelada ou com o job cortado — deixou
 * para trás) e no afterAll (limpa o que os testes desta rodada
 * criaram, mesmo os que falharam antes do passo de apagar pela
 * tela). Sem isso, rodada vermelha vazava post no feed de verdade
 * — visto pelo João em 25/12. Falha da varredura não derruba a
 * suíte: ela avisa e a próxima rodada tenta de novo.
 */
async function sweepSmokePosts(): Promise<void> {
  if (!hasCredentials) return;
  let api: APIRequestContext | null = null;
  try {
    api = await pwRequest.newContext({ baseURL });
    const login = await api.post('/api/login', {
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
      data: { username, password },
    });
    if (!login.ok()) {
      console.warn(`smoke sweep: login respondeu ${login.status()}`);
      return;
    }
    const list = await api.get(`/api/users/${username}/posts?size=50`);
    if (!list.ok()) {
      console.warn(`smoke sweep: lista respondeu ${list.status()}`);
      return;
    }
    const body = (await list.json()) as {
      items?: Array<{ publicId: string; title?: string }>;
    };
    for (const post of body.items ?? []) {
      if (post.title?.startsWith('Smoke')) {
        await api.delete(`/api/posts/${post.publicId}`, {
          headers: { 'X-Requested-With': 'XMLHttpRequest' },
        });
      }
    }
  } catch (error) {
    console.warn('smoke sweep falhou (a próxima rodada tenta de novo):', error);
  } finally {
    await api?.dispose();
  }
}

/** A casca renderizou de verdade (nada de tela branca). */
async function expectAppRendered(page: Page) {
  await expect(page.locator('#root')).not.toBeEmpty();
  await expect(page.locator('body')).not.toContainText('Algo deu errado');
}

test.describe('smoke público', () => {
  test('página de login renderiza o formulário', async ({ page }) => {
    await page.goto('/signin');
    await expectAppRendered(page);
    // Rótulos exatos: a busca da navbar ("Buscar usuários...") também
    // casa /usuário/ e vem antes no DOM — um seletor por regex com
    // .first() preenchia a busca em vez do campo do formulário, e o
    // login era submetido sem usuário (rodadas 40/41 da #630).
    await expect(page.getByLabel('Nome de usuário ou e-mail')).toBeVisible();
    await expect(page.getByLabel('Senha', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /entrar/i })).toBeVisible();
  });

  // Regressão da #680 (auditoria #734): rota recente do back
  // responde no ambiente publicado — deploy travado em versão
  // antiga passa a ser detectado pelo smoke, não pelo usuário.
  test('rota recente responde sem sessão (username-availability)', async ({
    page,
  }) => {
    const response = await page.request.get(
      '/api/users/username-availability?username=smoke',
    );
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(typeof body.available).toBe('boolean');
  });

  test('portfólio público abre com conteúdo', async ({ page }) => {
    await page.goto('/vitruvio');
    await expectAppRendered(page);
    await expect(page.getByText(/vitruvio/i).first()).toBeVisible();
  });
});

test.describe('configuração da suíte', () => {
  test.skip(!requireAuth, 'só no workflow agendado');

  test('credenciais de smoke configuradas', () => {
    expect(
      hasCredentials,
      'SMOKE_USERNAME/SMOKE_PASSWORD ausentes: configure os secrets da conta de smoke',
    ).toBe(true);
  });
});

test.describe('smoke autenticado', () => {
  // A varredura abre e fecha a rodada: limpa o vazamento de
  // rodadas mortas e o que esta rodada criar, falhe o que falhar.
  test.beforeAll(async () => {
    await sweepSmokePosts();
  });
  test.afterAll(async () => {
    await sweepSmokePosts();
  });

  test.beforeEach(async ({ page }) => {
    test.skip(!hasCredentials, 'sem SMOKE_USERNAME/SMOKE_PASSWORD no ambiente');
    await page.goto('/signin');
    await page.getByLabel('Nome de usuário ou e-mail').fill(username!);
    await page.getByLabel('Senha', { exact: true }).fill(password!);
    await page.getByRole('button', { name: /entrar/i }).click();
    await expect(page).toHaveURL(/\/feed/);
  });

  test('feed abre e o detalhe mostra os comentários', async ({ page }) => {
    await expectAppRendered(page);
    const firstPost = page.locator('article').first();
    await expect(firstPost).toBeVisible();
    // Quem abre o detalhe é o título do post (TitleButton) e a mídia;
    // clicar no texto do corpo não abre nada (rodada 43 da #630).
    await firstPost.locator('h2').first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    // A superfície da tela branca de 24/12: a seção de comentários
    // do detalhe precisa renderizar, com campo de escrita ou lista.
    await expect(dialog.getByPlaceholder(/coment/i).first()).toBeVisible();
  });

  // Regressão da #680 (auditoria #734): publicar com foto no
  // ambiente publicado — o upload que respondia 404 com o back
  // desatualizado agora é exercitado de ponta a ponta.
  test('publicar post com foto e a imagem aparece', async ({ page }) => {
    const title = `Smoke foto ${Date.now()}`;
    // A caixa de criar é um botão com o texto "Criar publicação"
    // (PostInput), não um campo com placeholder (rodada 43 da #630).
    await page.getByRole('button', { name: 'Criar publicação' }).click();
    const composer = page.getByRole('dialog');
    await expect(composer).toBeVisible();
    await composer.getByLabel(/título/i).fill(title);
    await composer
      .getByLabel(/conteúdo|descrição/i)
      .fill('Publicação com foto da suíte smoke pós-publicação.');
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==',
      'base64',
    );
    await composer
      .locator('input[type="file"]')
      .first()
      .setInputFiles({ name: 'smoke.png', mimeType: 'image/png', buffer: png });
    // A prévia renderiza a foto mais de uma vez no diálogo (principal
    // + miniatura): sem o .first() o expect estoura strict mode
    // (rodada 46 da #630).
    await expect(
      composer.locator('img[src^="data:image/png"]').first(),
    ).toBeVisible();
    await composer.getByRole('button', { name: /publicar/i }).click();
    const mine = page.locator('article', { hasText: title }).first();
    await expect(mine).toBeVisible();
    await expect(mine.locator('img').first()).toBeVisible();
    await mine.getByRole('button', { name: /excluir/i }).click();
    // A confirmação é o ConfirmAction do produto: role alertdialog,
    // botão "Confirmar". Buscar por role dialog não casava nunca e
    // o passo estourava o timeout inteiro (rodada 46 da #630).
    const confirm = page.getByRole('alertdialog');
    await confirm.getByRole('button', { name: 'Confirmar' }).click();
    await expect(page.locator('article', { hasText: title })).toHaveCount(0);
  });

  test('publicar e apagar uma publicação de smoke', async ({ page }) => {
    const title = `Smoke ${Date.now()}`;
    // A caixa de criar é um botão com o texto "Criar publicação"
    // (PostInput), não um campo com placeholder (rodada 43 da #630).
    await page.getByRole('button', { name: 'Criar publicação' }).click();
    const composer = page.getByRole('dialog');
    await expect(composer).toBeVisible();
    await composer.getByLabel(/título/i).fill(title);
    await composer
      .getByLabel(/conteúdo|descrição/i)
      .fill('Publicação automática da suíte smoke pós-publicação.');
    await composer.getByRole('button', { name: /publicar/i }).click();
    const mine = page.locator('article', { hasText: title }).first();
    await expect(mine).toBeVisible();
    await mine.getByRole('button', { name: /excluir/i }).click();
    // ConfirmAction: role alertdialog, botão "Confirmar" (idem o
    // teste da foto — dialog não casava e o passo dava timeout).
    const confirm = page.getByRole('alertdialog');
    await confirm.getByRole('button', { name: 'Confirmar' }).click();
    await expect(page.locator('article', { hasText: title })).toHaveCount(0);
  });
});
