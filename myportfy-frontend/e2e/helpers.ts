import { expect, type Page } from '@playwright/test';
import { PNG } from 'pngjs';

/**
 * Helpers da suíte E2E. Isolamento: cada teste que muta dados cria o
 * próprio usuário descartável (username único) via API e confirma o
 * e-mail pelo stub local (Mailpit). Nenhum teste depende de outro nem
 * da ordem de execução; o usuário semente do setup só serve para
 * leitura com o estado de autenticação salvo.
 */

export const API_URL = process.env.E2E_API_URL ?? 'http://localhost:8080';
export const MAILPIT_URL =
  process.env.E2E_MAILPIT_URL ?? 'http://localhost:8025';
export const PASSWORD = 'E2ePass@123';
export const SEED_POST_TITLE = 'Publicação semente E2E';

export type E2eUser = {
  username: string;
  email: string;
  fullName: string;
  password: string;
  /** Header Cookie com a sessão (access + refresh) após loginViaApi. */
  cookieHeader: string;
};

function uniqueSuffix(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.slice(
    -8,
  );
}

export function newUser(label = 'user'): E2eUser {
  const suffix = uniqueSuffix();
  const username = `e2e${suffix}`.slice(0, 16);
  // fullName aceita só letras e espaços (NameValidator do back):
  // dígito no nome recusa o cadastro com 422. Sufixo vira letras
  // para o nome continuar único e localizável na tela.
  const letters = suffix.replace(
    /[0-9]/g,
    (digit) => 'abcdefghij'[Number(digit)],
  );
  const safeLabel = label.replace(/[^a-zA-ZÀ-ú ]/g, '') || 'user';
  return {
    username,
    email: `${username}@e2e.local`,
    fullName: `Usuario ${safeLabel} ${letters}`,
    password: PASSWORD,
    cookieHeader: '',
  };
}

async function api(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${API_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
}

async function expectOk(response: Response, what: string): Promise<Response> {
  if (!response.ok) {
    throw new Error(
      `${what} falhou: ${response.status} ${await response.text()}`,
    );
  }
  return response;
}

/**
 * Token dummy que o widget de teste do Turnstile emite (#880): a
 * stack roda com as chaves de teste oficiais da Cloudflare, cuja
 * secret só aceita este token — é o mesmo valor que a tela de
 * cadastro recebe do widget de verdade.
 */
export const TURNSTILE_TEST_TOKEN = 'XXXX.DUMMY.TOKEN.XXXX';

/** Cadastra via API (sem confirmar o e-mail ainda). */
export async function registerViaApi(user: E2eUser): Promise<void> {
  const response = await api('/users', {
    method: 'POST',
    body: JSON.stringify({
      email: user.email,
      fullName: user.fullName,
      username: user.username,
      password: { password: user.password, confirmPassword: user.password },
      turnstileToken: TURNSTILE_TEST_TOKEN,
    }),
  });
  await expectOk(response, `cadastro de ${user.username}`);
}

/**
 * Espera no Mailpit (stub SMTP local, nenhuma cota real) um e-mail
 * para o endereço com um link no formato dado e devolve o link
 * exatamente como o usuário receberia.
 */
async function mailpitLink(
  email: string,
  pattern: RegExp,
  description: string,
): Promise<string> {
  const deadline = Date.now() + 30_000;
  let lastError = '';
  while (Date.now() < deadline) {
    try {
      const search = await fetch(
        `${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`,
      );
      const data = (await search.json()) as {
        messages?: Array<{ ID: string }>;
      };
      for (const summary of data.messages ?? []) {
        const message = await fetch(
          `${MAILPIT_URL}/api/v1/message/${summary.ID}`,
        );
        const body = (await message.json()) as { HTML?: string; Text?: string };
        const content = `${body.HTML ?? ''}\n${body.Text ?? ''}`.replaceAll(
          '&amp;',
          '&',
        );
        const match = content.match(pattern);
        if (match) return match[0];
        lastError = `e-mails encontrados sem link de ${description}`;
      }
    } catch (error) {
      lastError = String(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(
    `e-mail de ${description} para ${email} não chegou ao Mailpit: ${lastError}`,
  );
}

/**
 * Link da página de confirmação de conta (#1057): o e-mail aponta
 * para /confirmar-email/<token> no front, que chama a API por baixo.
 */
export async function confirmationLinkFromMailpit(
  email: string,
): Promise<string> {
  return mailpitLink(
    email,
    /https?:\/\/[^\s"'<>]*confirmar-email\/[^\s"'<>]+/,
    'confirmação',
  );
}

/** Link de liberação da troca de e-mail (#1057): vai ao e-mail atual. */
export async function emailChangeReleaseLinkFromMailpit(
  email: string,
): Promise<string> {
  return mailpitLink(
    email,
    /https?:\/\/[^\s"'<>]*confirmar-troca-email\/[^\s"'<>]+/,
    'liberação da troca de e-mail',
  );
}

/** Link de confirmação da troca de e-mail (#1057): vai ao e-mail novo. */
export async function emailChangeConfirmationLinkFromMailpit(
  email: string,
): Promise<string> {
  return mailpitLink(
    email,
    /https?:\/\/[^\s"'<>]*confirmar-novo-email\/[^\s"'<>]+/,
    'confirmação da troca de e-mail',
  );
}

/** Confirma a conta pelo token do e-mail (mesmo endpoint da página). */
export async function confirmEmail(user: E2eUser): Promise<void> {
  const link = await confirmationLinkFromMailpit(user.email);
  const token = new URL(link).pathname.split('/').pop();
  if (!token) throw new Error(`link de confirmação sem token: ${link}`);
  // #1225: GET não consome token; a confirmação é o POST, igual ao
  // clique no botão da página de confirmação.
  const response = await api(
    `/users/confirm-account?token=${encodeURIComponent(token)}`,
    {
      method: 'POST',
    },
  );
  await expectOk(response, `confirmação de ${user.username}`);
}

/**
 * Lê o e-mail de reativação (#763) no Mailpit e devolve o link da
 * página de retorno exatamente como o usuário receberia.
 */
export async function reactivationLinkFromMailpit(
  email: string,
): Promise<string> {
  const deadline = Date.now() + 30_000;
  let lastError = '';
  while (Date.now() < deadline) {
    try {
      const search = await fetch(
        `${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`,
      );
      const data = (await search.json()) as {
        messages?: Array<{ ID: string }>;
      };
      for (const summary of data.messages ?? []) {
        const message = await fetch(
          `${MAILPIT_URL}/api/v1/message/${summary.ID}`,
        );
        const body = (await message.json()) as { HTML?: string; Text?: string };
        const content = `${body.HTML ?? ''}\n${body.Text ?? ''}`.replaceAll(
          '&amp;',
          '&',
        );
        const match = content.match(
          /https?:\/\/[^\s"'<>]*reativar-conta\/confirmar\?token=[^\s"'<>]+/,
        );
        if (match) return match[0];
        lastError = 'e-mails encontrados sem link de reativação';
      }
    } catch (error) {
      lastError = String(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(
    `e-mail de reativação para ${email} não chegou ao Mailpit: ${lastError}`,
  );
}

/** Exclui a própria conta pela API (DELETE por publicId, #754/#767). */
export async function deleteAccountViaApi(user: E2eUser): Promise<void> {
  const me = await api('/users/me', {
    headers: { Cookie: user.cookieHeader },
  });
  await expectOk(me, `perfil de ${user.username}`);
  const profile = (await me.json()) as { publicId?: string };
  if (!profile.publicId) {
    throw new Error(`perfil de ${user.username} sem publicId`);
  }
  const response = await api(`/users/${encodeURIComponent(profile.publicId)}`, {
    method: 'DELETE',
    headers: { Cookie: user.cookieHeader },
  });
  await expectOk(response, `exclusão de ${user.username}`);
}

/** Login via API; guarda os cookies de sessão no usuário. */
export async function loginViaApi(user: E2eUser): Promise<E2eUser> {
  const response = await api('/login', {
    method: 'POST',
    body: JSON.stringify({ username: user.username, password: user.password }),
  });
  await expectOk(response, `login de ${user.username}`);
  const cookies = response.headers.getSetCookie();
  user.cookieHeader = cookies.map((cookie) => cookie.split(';')[0]).join('; ');
  if (!user.cookieHeader.includes('myportfy_token=')) {
    throw new Error(`login de ${user.username} não definiu cookie de sessão`);
  }
  return user;
}

/** Usuário descartável pronto: cadastrado, confirmado e logado (API). */
export async function createConfirmedUser(label = 'user'): Promise<E2eUser> {
  const user = newUser(label);
  await registerViaApi(user);
  await confirmEmail(user);
  return loginViaApi(user);
}

/** Usuário cadastrado e logado, mas com o e-mail NÃO confirmado (#1052). */
export async function createUnconfirmedUser(label = 'user'): Promise<E2eUser> {
  const user = newUser(label);
  await registerViaApi(user);
  return loginViaApi(user);
}

/**
 * Coloca a sessão do usuário no contexto do navegador sem passar pela
 * tela de login (a jornada de login em si é testada em auth.spec.ts).
 * O localStorage do usuário atual é preenchido pela própria tela ao
 * restaurar: aqui só entram os cookies httpOnly.
 */
export async function applySession(page: Page, user: E2eUser): Promise<void> {
  await loginViaApi(user);
  const cookies = user.cookieHeader.split('; ').map((pair) => {
    const [name, ...rest] = pair.split('=');
    return {
      name,
      value: rest.join('='),
      domain: 'localhost',
      path: name === 'myportfy_refresh' ? '/api/auth' : '/',
    };
  });
  await page.context().clearCookies();
  await page.context().addCookies(cookies);
  // O front restaura o usuário salvo do localStorage; sem ele a tela
  // nasce deslogada mesmo com cookie válido. Busca o perfil pela API
  // e grava o mesmo formato público que a store grava.
  const me = await api('/users/me', { headers: { Cookie: user.cookieHeader } });
  const profile = me.ok ? await me.json() : null;
  await page.goto('/');
  if (profile) {
    await page.evaluate((value) => {
      localStorage.setItem('my-portfy:_current', JSON.stringify(value));
    }, profile);
  }
}

/** Cria post via API como o usuário (setup de jornada, não o alvo). */
export async function createPostViaApi(
  user: E2eUser,
  data: {
    title: string;
    content: string;
    description?: string;
    categoriesId?: number[];
  },
): Promise<string> {
  const response = await api('/posts', {
    method: 'POST',
    headers: { Cookie: user.cookieHeader },
    body: JSON.stringify({
      title: data.title,
      description: data.description ?? '',
      content: data.content,
      ...(data.categoriesId ? { categoriesId: data.categoriesId } : {}),
    }),
  });
  await expectOk(response, `criação de post de ${user.username}`);
  // Desde a #569 a criação devolve o publicId (texto puro).
  return (await response.text()).trim();
}

/**
 * Id numérico de uma categoria pelo nome (setup de jornada): é o
 * id que o composer manda em categoriesId quando a hashtag da
 * categoria é escolhida na publicação.
 */
export async function getCategoryIdViaApi(
  user: E2eUser,
  name: string,
): Promise<number> {
  const response = await expectOk(
    await api('/categories', { headers: { Cookie: user.cookieHeader } }),
    'lista de categorias',
  );
  const categories = (await response.json()) as Array<{
    id: number;
    name: string;
  }>;
  const found = categories.find(
    (category) => category.name.toLowerCase() === name.toLowerCase(),
  );
  if (!found) throw new Error(`categoria ${name} não encontrada`);
  return found.id;
}

/**
 * Segue pela API (setup de jornada, não o alvo): o mesmo lote que a
 * tela manda desde a #792. Jornada que lê o feed Seguindo fica
 * isolada dos posts que outros testes publicam em paralelo (#1182).
 */
export async function followViaApi(
  follower: E2eUser,
  target: E2eUser,
): Promise<void> {
  const me = await expectOk(
    await api('/users/me', { headers: { Cookie: target.cookieHeader } }),
    `perfil de ${target.username}`,
  );
  const { publicId } = (await me.json()) as { publicId: string };
  const response = await api('/users/follows/batch', {
    method: 'POST',
    headers: { Cookie: follower.cookieHeader },
    body: JSON.stringify({
      items: [{ userId: publicId, following: true, at: Date.now() }],
    }),
  });
  await expectOk(response, `${follower.username} seguir ${target.username}`);
  const body = (await response.json()) as {
    results?: { status?: string }[];
  };
  if (body.results?.[0]?.status === 'DISCARDED') {
    throw new Error(
      `${follower.username} seguir ${target.username} descartado`,
    );
  }
}

/**
 * Anexa uma foto ao post pela API (setup de jornada, não o alvo).
 * Desde a #1109, no PC o post aberto é o modal de duas colunas e
 * post SEM foto não abre (é lido no feed; o link direto cai no
 * feed): jornada que exercita o detalhe no desktop precisa de um
 * post com mídia. Os bytes não importam — o stub de imagens da
 * stack devolve a URL sem conteúdo —, o que conta é o post ter
 * foto; a geometria da imagem, quando é o alvo, se serve por
 * interceptação de rota (padrão da jornada da #1014).
 */
export async function addPhotoToPost(
  user: E2eUser,
  postId: string,
  name = 'foto.png',
): Promise<void> {
  const form = new FormData();
  form.append(
    'file',
    new Blob([new Uint8Array(solidPng())], { type: 'image/png' }),
    name,
  );
  const response = await fetch(`${API_URL}/posts/${postId}/images`, {
    method: 'POST',
    headers: { Cookie: user.cookieHeader },
    body: form,
  });
  await expectOk(response, `upload de foto no post ${postId}`);
}

/**
 * Garante o portfólio do usuário: GET /templates/me cria o padrão.
 * Sem template salvo, a busca de portfólios não encontra o usuário.
 */
export async function ensurePortfolioViaApi(user: E2eUser): Promise<void> {
  const response = await api('/templates/me', {
    headers: { Cookie: user.cookieHeader },
  });
  await expectOk(response, `portfólio de ${user.username}`);
}

/** Login pela tela, como o usuário faz. */
export async function loginViaUi(page: Page, user: E2eUser): Promise<void> {
  await page.goto('/signin');
  await page.getByLabel(/nome de usuário ou e-mail/i).fill(user.username);
  await page.getByLabel(/^senha$/i).fill(user.password);
  await page.getByRole('button', { name: /^entrar$/i }).click();
  await expect(page).toHaveURL(/\/feed/);
}

/** Logout pela interface (menu do perfil no desktop, drawer no mobile). */
export async function logoutViaUi(page: Page, username: string): Promise<void> {
  // O caminho é o da largura da tela (a casca troca em 768px, o
  // lteMedium do tema) — sondar visibilidade no instante corria
  // com a carga da sessão e mandava o desktop para o caminho do
  // celular, onde o botão nem existe (#1074).
  const viewport = page.viewportSize();
  const isDesktop = viewport !== null && viewport.width > 768;
  if (isDesktop) {
    await page.getByRole('button', { name: new RegExp(username) }).click();
    // No menu do perfil, o Sair é menuitem, não button.
    await page.getByRole('menuitem', { name: /^sair$/i }).click();
  } else {
    await page.getByRole('button', { name: /abrir menu/i }).click();
    const drawer = page.getByRole('dialog', { name: 'Menu' });
    await drawer.getByRole('button', { name: /^sair$/i }).click();
  }
  await expect(page).toHaveURL(/\/signin/);
}

/** Aguarda a stack descartável responder (front, back e Mailpit). */
export async function waitForStack(): Promise<void> {
  const targets = [
    `${process.env.E2E_BASE_URL ?? 'http://localhost:3000'}/`,
    `${API_URL}/health`,
    `${MAILPIT_URL}/api/v1/info`,
  ];
  for (const target of targets) {
    const deadline = Date.now() + 120_000;
    let ok = false;
    while (Date.now() < deadline && !ok) {
      try {
        ok = (await fetch(target)).ok;
      } catch {
        ok = false;
      }
      if (!ok) await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    if (!ok)
      throw new Error(
        `stack E2E não respondeu em ${target} (suba o docker-compose.e2e.yml)`,
      );
  }
}

/**
 * PNG válido gerado na hora (64x64, cor sólida) para upload real na
 * stack E2E. O clássico 1x1 em base64 é tolerado pelo navegador, mas
 * o ImageIO do back rejeita os dados — arquivo de teste precisa ser
 * íntegro como o de um usuário.
 */
export function solidPng(red = 92, green = 235, blue = 174): Buffer {
  const png = new PNG({ width: 64, height: 64 });
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = red;
    png.data[i + 1] = green;
    png.data[i + 2] = blue;
    png.data[i + 3] = 255;
  }
  return PNG.sync.write(png);
}

/**
 * PNG grande de verdade (2200x1100, ~9,7MB): ruído pseudoaleatório
 * não comprime, então o arquivo passa de 5MB e de 2048px — o caso da
 * foto de celular que o upload em resolução real (#523) atende.
 */
export function largeNoisyPng(width = 2200, height = 1100): Buffer {
  const png = new PNG({ width, height });
  let seed = 42;
  for (let i = 0; i < png.data.length; i += 1) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    png.data[i] = seed % 256;
  }
  return PNG.sync.write(png);
}
