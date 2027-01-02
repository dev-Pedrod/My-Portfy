import { test, expect } from '@playwright/test';
import { PNG } from 'pngjs';
import {
  confirmationLinkFromMailpit,
  createConfirmedUser,
  loginViaUi,
  logoutViaUi,
  newUser,
} from './helpers';

// Jornadas de autenticação partem deslogadas, sem o estado salvo.
test.use({ storageState: { cookies: [], origins: [] } });

test.describe('autenticação', () => {
  test('cadastro pela tela, confirmação pelo e-mail do stub e publicação liberada @smoke', async ({
    page,
  }) => {
    const user = newUser('cadastro');
    await page.goto('/signup');
    // Cadastro em etapas (#586, #1166): 1 Sobre você, 2 Escolha
    // seu avatar, 3 Sua conta, 4 Sua senha. Sem escolher avatar,
    // o Pular mantém o padrão (a bolinha).
    await page.getByLabel(/nome completo/i).fill(user.fullName);
    await page.getByRole('button', { name: /^continuar$/i }).click();
    // A frase "Escolha seu avatar" aparece duas vezes na página,
    // pelo desenho aprovado (#1166): é o título grande da coluna de
    // boas-vindas e o título da etapa dentro do cartão. A jornada
    // confere o da etapa, então o seletor é o título dentro do
    // formulário (o da coluna fica fora dele).
    await expect(
      page.locator('form').getByRole('heading', { name: 'Escolha seu avatar' }),
    ).toBeVisible();
    await page.getByRole('button', { name: /^pular$/i }).click();
    await page.getByLabel(/e-mail/i).fill(user.email);
    await page.getByLabel(/nome de usuário/i).fill(user.username);
    await page.getByRole('button', { name: /^continuar$/i }).click();
    await page.getByLabel(/^senha/i).fill(user.password);
    await page.getByLabel(/confirme a senha/i).fill(user.password);
    await page.getByRole('button', { name: /criar minha conta/i }).click();

    // Sucesso mostra os confetes e segue: cadastro loga direto e
    // cai no feed.
    await expect(page.getByText('Conta criada!')).toBeVisible({
      timeout: 20_000,
    });
    await expect(page).toHaveURL(/\/feed/);

    // O link é o mesmo que chegaria na caixa de entrada; aqui quem
    // entrega é o Mailpit local, sem gastar cota de provedor real.
    const link = await confirmationLinkFromMailpit(user.email);
    const confirmPage = await page.context().newPage();
    await confirmPage.goto(link);
    // O link cai na página amigável do front (#1057), não mais na
    // resposta crua da API ("Confirmed!"). Abrir não consome o
    // token (#1225): quem confirma é o clique no botão da página.
    await confirmPage.getByRole('button', { name: 'Confirmar e-mail' }).click();
    await expect(confirmPage.getByText(/e-mail confirmado/i)).toBeVisible({
      timeout: 20_000,
    });
    await confirmPage.close();

    // E-mail confirmado libera publicar (sem confirmar seria 403).
    await page.goto('/feed');
    await page
      .getByRole('button', { name: /criar publicação/i })
      .first()
      .click();
    const dialog = page.getByRole('dialog');
    await dialog
      .getByRole('textbox', { name: /^título$/i })
      .fill(`Post de ${user.username}`);
    await dialog
      .getByLabel(/conteúdo da publicação/i)
      .fill('Primeira publicação após confirmar o e-mail.');
    await dialog.getByRole('button', { name: /^publicar$/i }).click();
    await expect(page.getByText(`Post de ${user.username}`)).toBeVisible();
  });

  test('cadastro escolhendo o gênero nos chips com ícone (#1051) @smoke', async ({
    page,
  }) => {
    const user = newUser('genero');
    await page.goto('/signup');
    // Chips da #1051: ícone visível sobre o rótulo, seleção no
    // estado do radio e resumo da etapa final com o gênero escolhido.
    const chip = page.getByRole('radio', { name: 'Feminino' });
    await expect(chip.locator('svg')).toBeVisible();
    await expect(chip).toHaveAttribute('aria-checked', 'false');
    await chip.click();
    await expect(chip).toHaveAttribute('aria-checked', 'true');

    await page.getByLabel(/nome completo/i).fill(user.fullName);
    await page.getByRole('button', { name: /^continuar$/i }).click();
    // Etapa de avatar (#1166): Continuar sem escolher também vale
    // o padrão.
    await page.getByRole('button', { name: /^continuar$/i }).click();
    await page.getByLabel(/e-mail/i).fill(user.email);
    await page.getByLabel(/nome de usuário/i).fill(user.username);
    await page.getByRole('button', { name: /^continuar$/i }).click();
    const summary = page.getByLabel(/resumo dos seus dados/i);
    await expect(summary.getByText('Gênero')).toBeVisible();
    await expect(summary.getByText('Feminino')).toBeVisible();
    await page.getByLabel(/^senha/i).fill(user.password);
    await page.getByLabel(/confirme a senha/i).fill(user.password);
    await page.getByRole('button', { name: /criar minha conta/i }).click();
    await expect(page.getByText('Conta criada!')).toBeVisible();
    await expect(page).toHaveURL(/\/feed/);
  });

  test('cadastro escolhendo um avatar da biblioteca na etapa 2 (#1166)', async ({
    page,
  }) => {
    const user = newUser('avatar');
    await page.goto('/signup');
    await page.getByLabel(/nome completo/i).fill(user.fullName);
    await page.getByRole('button', { name: /^continuar$/i }).click();

    // A biblioteca abre com a bolinha padrão primeiro e o crédito
    // da licença no rodapé; escolher marca o anel no item. O título
    // conferido é o da etapa, dentro do formulário (a frase também
    // é o título da coluna de boas-vindas, fora dele).
    await expect(
      page.locator('form').getByRole('heading', { name: 'Escolha seu avatar' }),
    ).toBeVisible();
    await expect(
      page.getByText('Avatares: Personas by Draftbit'),
    ).toBeVisible();
    const first = page.getByRole('radio', { name: 'Avatar 1', exact: true });
    await first.click();
    await expect(first).toHaveAttribute('aria-checked', 'true');
    await page.getByRole('button', { name: /^continuar$/i }).click();

    await page.getByLabel(/e-mail/i).fill(user.email);
    await page.getByLabel(/nome de usuário/i).fill(user.username);
    await page.getByRole('button', { name: /^continuar$/i }).click();
    await page.getByLabel(/^senha/i).fill(user.password);
    await page.getByLabel(/confirme a senha/i).fill(user.password);
    await page.getByRole('button', { name: /criar minha conta/i }).click();
    await expect(page.getByText('Conta criada!')).toBeVisible();
    await expect(page).toHaveURL(/\/feed/);

    // A escolha salva aparece no avatar do perfil (o f1 é o
    // primeiro da galeria).
    await page.goto('/profile');
    const avatar = page.getByAltText('Foto de perfil');
    await expect(avatar).toBeVisible();
    await expect(avatar).toHaveAttribute('src', /f1/);
  });

  test('manchas do cadastro ficam atrás do cartão no celular (#681)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/signup');
    const card = page.locator('section', {
      has: page.getByText('Crie sua conta grátis'),
    });
    await expect(card).toBeVisible();
    const box = await card.boundingBox();
    if (!box) throw new Error('cartão do cadastro sem caixa');

    // Um ponto do respiro interno do cartão (longe de texto e campos)
    // tem que pintar na cor sólida do cartão: se a mancha passar por
    // cima, o pixel sai lavado de menta.
    const shot = PNG.sync.read(await page.screenshot());
    const viewport = page.viewportSize();
    if (!viewport) throw new Error('viewport ausente');
    const scale = shot.width / viewport.width;
    const x = Math.round((box.x + 10) * scale);
    const y = Math.round((box.y + 10) * scale);
    const idx = (y * shot.width + x) * 4;
    const [r, g, b] = [shot.data[idx], shot.data[idx + 1], shot.data[idx + 2]];
    expect(r).toBeGreaterThan(245);
    expect(g).toBeGreaterThan(245);
    expect(b).toBeGreaterThan(245);
  });

  // Regressão da #321 — coberto por este teste (auditoria #734).
  test('login, logout e volta para a tela de entrada', async ({ page }) => {
    const user = await createConfirmedUser('login');
    await loginViaUi(page, user);
    await page.evaluate(() =>
      localStorage.setItem('my-portfy:_portfolio-draft', '{"draft":1}'),
    );
    await logoutViaUi(page, user.username);
    // Logout não deixa dado da conta no navegador compartilhado.
    const stored = await page.evaluate(() => ({
      current: localStorage.getItem('my-portfy:_current'),
      draft: localStorage.getItem('my-portfy:_portfolio-draft'),
    }));
    expect(stored).toEqual({ current: null, draft: null });
    // Área privada sem sessão volta para o login.
    await page.goto('/profile');
    await expect(page).toHaveURL(/\/signin/);
  });

  // Regressão da #1067: logout voluntário não grava destino de
  // retorno. O login seguinte cai no feed, não na última página, e
  // a tela de login não mostra o convite da guarda.
  test('logout voluntário: login seguinte cai no feed, sem retorno à última página @smoke', async ({
    page,
  }) => {
    const user = await createConfirmedUser('retorno');
    await loginViaUi(page, user);
    await page.goto('/salvos');
    await expect(page).toHaveURL(/\/salvos/);

    await logoutViaUi(page, user.username);
    await expect(page.getByText('Faça login para continuar.')).toHaveCount(0);

    // Entrar de novo pelo formulário já aberto, sem goto: um goto
    // trocaria o state da rota e esconderia o retorno gravado.
    await page.getByLabel(/nome de usuário ou e-mail/i).fill(user.username);
    await page.getByLabel(/^senha$/i).fill(user.password);
    await page.getByRole('button', { name: /^entrar$/i }).click();
    await expect(page).toHaveURL(/\/feed/);
  });

  // Regressão da #1067: o retorno só vale para quem tentou abrir
  // página protegida sem estar logado.
  test('acesso sem login a página protegida: login volta para a página pedida', async ({
    page,
  }) => {
    const user = await createConfirmedUser('guardado');
    await page.goto('/salvos');
    await expect(page).toHaveURL(/\/signin/);
    await expect(page.getByText('Faça login para continuar.')).toBeVisible();

    await page.getByLabel(/nome de usuário ou e-mail/i).fill(user.username);
    await page.getByLabel(/^senha$/i).fill(user.password);
    await page.getByRole('button', { name: /^entrar$/i }).click();
    await expect(page).toHaveURL(/\/salvos/);
  });

  // Regressão da #172 — coberto por este teste (auditoria #734).
  test('sessão renova pelo refresh quando o access expira', async ({
    page,
  }) => {
    const user = await createConfirmedUser('refresh');
    await loginViaUi(page, user);

    // Simula o access token expirado: só o cookie de refresh fica.
    const cookies = await page.context().cookies();
    await page.context().clearCookies();
    await page
      .context()
      .addCookies(cookies.filter((cookie) => cookie.name !== 'myportfy_token'));

    await page.goto('/profile');
    // Continua logado: o front renova de forma transparente.
    await expect(page).toHaveURL(/\/profile/);
    await expect(page.getByText(user.fullName).first()).toBeVisible();
  });

  test('credencial errada não entra e não vaza o campo', async ({ page }) => {
    const user = await createConfirmedUser('errada');
    await page.goto('/signin');
    await page.getByLabel(/nome de usuário ou e-mail/i).fill(user.username);
    await page.getByLabel(/^senha$/i).fill('SenhaErrada123');
    await page.getByRole('button', { name: /^entrar$/i }).click();
    await expect(page).toHaveURL(/\/signin/);
    await expect(page.getByRole('button', { name: /^entrar$/i })).toBeVisible();
  });
});

test.describe('navbar nas telas de autenticação (#367)', () => {
  test('login mostra navbar com busca visível e logo para a Comunidade', async ({
    page,
  }) => {
    await page.goto('/signin');
    await expect(
      page.getByRole('searchbox', {
        name: /buscar usuários, postagens e portfólios/i,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: /comunidade/i }).first(),
    ).toHaveAttribute('href', '/feed');
  });
});
