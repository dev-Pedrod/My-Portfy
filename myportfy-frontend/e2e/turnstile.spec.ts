import { test, expect } from '@playwright/test';
import { loginViaApi, newUser, type E2eUser } from './helpers';

// Jornadas do desafio anti-robô partem deslogadas, sem o estado salvo.
test.use({ storageState: { cookies: [], origins: [] } });

const API_URL = process.env.E2E_API_URL ?? 'http://localhost:8080';

function signupBody(user: E2eUser, turnstileToken?: string) {
  return JSON.stringify({
    email: user.email,
    fullName: user.fullName,
    username: user.username,
    password: { password: user.password, confirmPassword: user.password },
    ...(turnstileToken ? { turnstileToken } : {}),
  });
}

async function postSignup(user: E2eUser, turnstileToken?: string) {
  return fetch(`${API_URL}/users`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: signupBody(user, turnstileToken),
  });
}

/**
 * Desafio anti-robô (#880) contra a stack com a secret de teste
 * oficial da Cloudflare no back, validada no dublê local do
 * siteverify. Desde a #1231 o widget do front é o de teste: o
 * servidor anuncia o modo pelo /auth/config e o componente emite
 * o token localmente, sem carregar o script do provedor — a suíte
 * não depende do Cloudflare ao vivo no navegador. O bloqueio sem
 * token se prova pela API, direto no servidor.
 */
test.describe('desafio anti-robô (#880)', () => {
  test('cadastro pela tela com o widget de teste completa e entra @smoke', async ({
    page,
  }) => {
    // #1231: nenhuma chamada ao provedor sai do navegador; o
    // token do cadastro nasce local, no modo de teste.
    const providerCalls: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('challenges.cloudflare.com')) {
        providerCalls.push(request.url());
      }
    });
    const user = newUser('turnstile');
    await page.goto('/signup');
    await page.getByLabel(/nome completo/i).fill(user.fullName);
    await page.getByRole('button', { name: /^continuar$/i }).click();
    await page.getByRole('button', { name: /^pular$/i }).click();
    await page.getByLabel(/e-mail/i).fill(user.email);
    await page.getByLabel(/nome de usuário/i).fill(user.username);
    await page.getByRole('button', { name: /^continuar$/i }).click();
    await page.getByLabel(/^senha/i).fill(user.password);
    await page.getByLabel(/confirme a senha/i).fill(user.password);

    // O token local libera o envio (o clique do Playwright espera
    // o botão habilitar).
    await page.getByRole('button', { name: /criar minha conta/i }).click();
    await expect(page.getByText('Conta criada!')).toBeVisible({
      timeout: 20_000,
    });
    await expect(page).toHaveURL(/\/feed/);
    expect(providerCalls).toEqual([]);
  });

  test('sem token, cadastro e recuperação são barrados no servidor @smoke', async () => {
    const user = newUser('semtoken');

    const signup = await postSignup(user);
    expect(signup.status).toBe(403);
    expect((await signup.json()).code).toBe('CAPTCHA_REQUIRED');

    const forgot = await fetch(
      `${API_URL}/auth/forgot-password?email=${encodeURIComponent(user.email)}`,
      { method: 'POST' },
    );
    expect(forgot.status).toBe(403);
    expect((await forgot.json()).code).toBe('CAPTCHA_REQUIRED');

    // Nada nasceu do cadastro barrado: o login não encontra a conta.
    await expect(loginViaApi(user)).rejects.toThrow();
  });

  // Token inválido → 403 CAPTCHA_INVALID não é exercitável nesta stack: o
  // secret de teste oficial da Cloudflare usado nela aprova QUALQUER token
  // por desenho. A recusa do token inválido é coberta onde o verificador é
  // controlável: CaptchaFlowIntegrationTest (cadastro, recuperação e login
  // progressivo com o verificador stubado).

  test('recuperação pela tela usa o token local e não chama o provedor (#1231)', async ({
    page,
  }) => {
    const providerCalls: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('challenges.cloudflare.com')) {
        providerCalls.push(request.url());
      }
    });
    await page.goto('/forgot');
    await page.getByLabel('E-mail').fill('alguem@example.com');
    await page.getByRole('button', { name: 'Enviar' }).click();

    await expect(
      page.getByRole('heading', { name: 'Verifique seu email' }),
    ).toBeVisible({ timeout: 20_000 });
    expect(providerCalls).toEqual([]);
  });

  test('com a configuração do desafio inacessível, a recuperação mostra o erro de carregamento, trava o envio e recupera ao reconsultar (#961)', async ({
    page,
  }) => {
    // A fonte única do estado (#905) fora do ar: a consulta ao
    // /auth/config aborta sempre, como numa falha persistente de
    // rede — o formulário não pode cair no "carregando" eterno
    // nem enviar sem saber se o desafio é exigido (#961).
    let configBlocked = true;
    await page.route(/\/auth\/config/, (route) => {
      if (configBlocked) {
        return route.abort();
      }
      return route.continue();
    });
    await page.goto('/forgot');
    await page.getByLabel('E-mail').fill('alguem@example.com');

    await expect(
      page.getByText(/não foi possível carregar a configuração/i),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Enviar' })).toBeDisabled();

    // A consulta volta: o botão de tentar de novo reconsulta e o
    // estado normal (widget de teste, que resolve sozinho)
    // retorna sem recarregar a página.
    configBlocked = false;
    await page.getByRole('button', { name: 'Tentar novamente' }).click();

    await expect(
      page.getByText(/não foi possível carregar a configuração/i),
    ).toBeHidden();
    await expect(page.getByRole('button', { name: 'Enviar' })).toBeEnabled({
      timeout: 15_000,
    });
  });
});
