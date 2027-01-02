import { test, expect } from '@playwright/test';
import { applySession, createConfirmedUser } from './helpers';

// Rota do portfólio em /p/:username, redirect do link legado
// /:username e página 404 padrão do produto.
test.describe('rota do portfólio e 404 padrão', () => {
  test('link legado /:username redireciona para /p/:username @smoke', async ({
    page,
  }) => {
    const owner = await createConfirmedUser('rotalegado');
    await applySession(page, owner);

    await page.goto(`/${owner.username}`);

    await expect(page).toHaveURL(new RegExp(`/p/${owner.username}$`));
    // A página pública do dono mostra o atalho de edição.
    await expect(
      page.getByRole('link', { name: /editar portfólio/i }),
    ).toBeVisible();
  });

  test('/p/:username abre o portfólio direto, sem redirect', async ({
    page,
  }) => {
    const owner = await createConfirmedUser('rotanova');
    await applySession(page, owner);

    await page.goto(`/p/${owner.username}`);

    await expect(page).toHaveURL(new RegExp(`/p/${owner.username}$`));
    await expect(
      page.getByRole('link', { name: /editar portfólio/i }),
    ).toBeVisible();
  });

  test('endereço institucional sem página cai no 404 padrão @smoke', async ({
    page,
  }) => {
    await page.goto('/privacy');

    await expect(
      page.getByRole('heading', { name: 'Página não encontrada' }),
    ).toBeVisible();
    await expect(page.getByText('Portfólio não encontrado')).toHaveCount(0);
    await expect(page).toHaveURL(/\/privacy$/);
  });

  // #965: segmento fora do comprimento de username (3 a 16) nunca
  // foi portfólio de ninguém: 404 padrão, sem redirect para /p/.
  test('segmento fora do comprimento de username cai no 404 padrão @smoke', async ({
    page,
  }) => {
    await page.goto('/ab');

    await expect(
      page.getByRole('heading', { name: 'Página não encontrada' }),
    ).toBeVisible();
    await expect(page.getByText('Portfólio não encontrado')).toHaveCount(0);
    await expect(page).toHaveURL(/\/ab$/);

    await page.goto('/abcdefghijklmnopq');

    await expect(
      page.getByRole('heading', { name: 'Página não encontrada' }),
    ).toBeVisible();
    await expect(page.getByText('Portfólio não encontrado')).toHaveCount(0);
    await expect(page).toHaveURL(/\/abcdefghijklmnopq$/);
  });

  // #985: URL artesanal com espaço codificado nas pontas — a
  // decisão e o redirect usam o segmento aparado: username válido
  // redireciona para /p/ sem o espaço; fora da régua depois de
  // aparado cai no 404 padrão.
  test('link legado com espaço codificado redireciona com o segmento aparado @smoke', async ({
    page,
  }) => {
    const owner = await createConfirmedUser('rotaespaco');
    await applySession(page, owner);

    await page.goto(`/${owner.username}%20`);

    await expect(page).toHaveURL(new RegExp(`/p/${owner.username}$`));
    await expect(
      page.getByRole('link', { name: /editar portfólio/i }),
    ).toBeVisible();
  });

  test('segmento fora da régua com espaço codificado cai no 404 padrão @smoke', async ({
    page,
  }) => {
    await page.goto('/ab%20');

    await expect(
      page.getByRole('heading', { name: 'Página não encontrada' }),
    ).toBeVisible();
    await expect(page.getByText('Portfólio não encontrado')).toHaveCount(0);
    await expect(page).toHaveURL(/\/ab%20$/);
  });

  test('endereço de vários segmentos desconhecidos cai no 404 padrão', async ({
    page,
  }) => {
    await page.goto('/alguma/coisa');

    await expect(
      page.getByRole('heading', { name: 'Página não encontrada' }),
    ).toBeVisible();
  });

  // #962: /forgot, /test e /reativar-conta são rotas reais do
  // produto — abrem a própria página, nunca o redirect legado
  // para /p/:username.
  test('rotas reais da #962 não viram portfólio pelo link legado @smoke', async ({
    page,
  }) => {
    // Jornada de visitante, sem a sessão salva do setup: é ela
    // que faz o /test cair no login em vez de abrir o editor.
    await page.context().clearCookies();
    await page.goto('/signin');
    await page.evaluate(() => localStorage.clear());

    // O marcador da rota real é o botão do formulário, não o
    // título de boas-vindas do AuthLayout: no celular a coluna de
    // boas-vindas some por desenho (#586) e o título fica oculto.
    await page.goto('/forgot');
    await expect(
      page.getByRole('button', { name: 'Enviar', exact: true }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/forgot$/);
    await expect(page.getByText('Portfólio não encontrado')).toHaveCount(0);

    await page.goto('/reativar-conta');
    await expect(
      page.getByRole('button', { name: 'Enviar link de reativação' }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/reativar-conta$/);
    await expect(page.getByText('Portfólio não encontrado')).toHaveCount(0);

    // /test é o editor (rota privada): sem sessão, a guarda manda
    // para o login — prova de que a rota real respondeu, e não o
    // redirect de portfólio.
    await page.goto('/test');
    await expect(page).toHaveURL(/\/signin$/);
  });

  // #962: segmento reservado sem página própria (o prefixo de
  // /reset-password/:token e o de /u/:username) cai no 404 padrão,
  // sem tentar /p/.
  test('prefixos reservados da #962 caem no 404 padrão @smoke', async ({
    page,
  }) => {
    await page.goto('/reset-password');
    await expect(
      page.getByRole('heading', { name: 'Página não encontrada' }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/reset-password$/);
    await expect(page.getByText('Portfólio não encontrado')).toHaveCount(0);

    await page.goto('/u');
    await expect(
      page.getByRole('heading', { name: 'Página não encontrada' }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/u$/);
  });

  test('/p/:username inexistente mantém o 404 específico do portfólio', async ({
    page,
  }) => {
    await page.goto('/p/usuario-que-nao-existe');

    await expect(
      page.getByRole('heading', { name: 'Portfólio não encontrado' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Página não encontrada' }),
    ).toHaveCount(0);
  });
});
