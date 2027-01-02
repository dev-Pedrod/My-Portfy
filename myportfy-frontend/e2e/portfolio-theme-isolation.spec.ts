import { expect, test, type Page } from '@playwright/test';

import { API_URL, createConfirmedUser, type E2eUser } from './helpers';

/**
 * Isolamento do tema no portfólio (#936): o tema do app (claro/
 * escuro) governa o chrome do app, mas o conteúdo do portfólio é
 * do usuário — tem paleta própria (--pf-*) e renderiza idêntico
 * nos dois temas. A jornada monta um portfólio com os blocos
 * medidos na auditoria (card, legenda de foto, CTA e caixa de
 * contato), lê as cores computadas da página pública no claro,
 * grava o modo escuro no aparelho, recarrega e exige as mesmas
 * cores — e os valores da paleta do dono, não os do tema do app.
 *
 * Usuário próprio descartável (padrão da suíte): a jornada grava
 * o portfólio dele via API e não usa a conta semente.
 *
 * O selo "Feito com MyPortfy" (#916) entra na mesma leitura: ele é
 * conteúdo do portfólio, então as cores dele são as da paleta do
 * produto para o tom do template (aqui, o claro) e não mudam com o
 * tema do app.
 */

type Section = {
  type: string;
  items: Record<string, unknown>[];
  [key: string]: unknown;
};

type PortfolioPayload = {
  sections: Section[];
  [key: string]: unknown;
};

async function api(
  user: E2eUser,
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  return fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Cookie: user.cookieHeader,
      ...(init.headers ?? {}),
    },
  });
}

/** Portfólio com paleta explícita e os blocos da auditoria na seção Sobre. */
async function seedPortfolio(user: E2eUser): Promise<void> {
  const current = (await (
    await api(user, '/templates/me')
  ).json()) as PortfolioPayload;

  const itemBase = current.sections
    .flatMap((section) => section.items)
    .at(0) as Record<string, unknown>;
  const block = (patch: Record<string, unknown>) => ({
    ...itemBase,
    subtitle: null,
    description: null,
    imageUrl: null,
    linkUrl: null,
    postPublicId: null,
    icon: null,
    kind: null,
    ...patch,
  });

  const sections = current.sections.map((section) =>
    section.type === 'ABOUT'
      ? {
          ...section,
          items: [
            block({
              kind: 'CARD',
              title: 'Cartão do tema',
              description: 'Descrição do cartão do tema.',
              linkUrl: 'https://exemplo.com/cartao',
              sortOrder: 0,
            }),
            block({
              kind: 'IMAGE',
              title: 'Legenda do tema',
              imageUrl: 'https://cdn.example.com/foto-tema.jpg',
              sortOrder: 1,
            }),
            block({
              kind: 'CTA',
              title: 'Falar agora',
              linkUrl: 'https://exemplo.com/contato',
              sortOrder: 2,
            }),
          ],
        }
      : section,
  );

  const response = await api(user, '/templates/me', {
    method: 'PUT',
    body: JSON.stringify({
      ...current,
      photoUrl: null,
      accentColor: '#5CEBAE',
      backgroundColor: '#FCFCFC',
      textColor: '#2F2E41',
      headingColor: '#101522',
      sections,
    }),
  });
  expect(response.ok, 'salvar o portfólio da jornada').toBeTruthy();
}

type PortfolioColors = {
  cardBackground: string;
  cardBorder: string;
  captionColor: string;
  ctaColor: string;
  contactBorder: string;
  heroArtSrc: string | null;
  heroArtFilter: string;
  badgeBackground: string;
  badgeBorder: string;
  badgeColor: string;
  badgeHref: string | null;
};

async function readColors(page: Page): Promise<PortfolioColors> {
  const card = page.locator('#pf-about a', { hasText: 'Ver mais' });
  await expect(card).toBeVisible();
  return page.evaluate(() => {
    const styleOf = (el: Element | null) =>
      el ? window.getComputedStyle(el) : null;
    // O cartão é o primeiro ancestral com borda do link "Ver mais".
    let cardEl: Element | null =
      [...document.querySelectorAll('#pf-about a')].find(
        (a) => a.textContent?.trim() === 'Ver mais',
      ) ?? null;
    while (
      cardEl &&
      window.getComputedStyle(cardEl).borderTopStyle === 'none'
    ) {
      cardEl = cardEl.parentElement;
    }
    const cardStyle = styleOf(cardEl);
    const captionStyle = styleOf(
      document.querySelector('#pf-about figcaption'),
    );
    const ctaStyle = styleOf(
      [...document.querySelectorAll('#pf-about a')].find(
        (a) => a.textContent?.trim() === 'Falar agora',
      ) ?? null,
    );
    const contactStyle = styleOf(document.querySelector('#pf-contact > div'));
    const heroArt = document.querySelector<HTMLImageElement>(
      'img[alt="Ilustração do portfólio"]',
    );
    const badgeLink = document.querySelector(
      'a[aria-label^="Feito com MyPortfy"]',
    );
    const badgeBarStyle = styleOf(badgeLink?.parentElement ?? null);
    const badgeLinkStyle = styleOf(badgeLink);
    return {
      cardBackground: cardStyle?.backgroundColor ?? '',
      cardBorder: cardStyle?.borderTopColor ?? '',
      captionColor: captionStyle?.color ?? '',
      ctaColor: ctaStyle?.color ?? '',
      contactBorder: contactStyle?.borderTopColor ?? '',
      heroArtSrc: heroArt?.getAttribute('src') ?? null,
      // A sombra da foto do hero também é do portfólio, não do app.
      heroArtFilter: styleOf(heroArt)?.filter ?? '',
      // O selo é conteúdo do portfólio: paleta do produto pelo tom
      // do template, idêntica nos dois temas do app (#916).
      badgeBackground: badgeBarStyle?.backgroundColor ?? '',
      badgeBorder: badgeBarStyle?.borderTopColor ?? '',
      badgeColor: badgeLinkStyle?.color ?? '',
      badgeHref: badgeLink?.getAttribute('href') ?? null,
    };
  });
}

test.describe('portfólio público — isolamento do tema do app', () => {
  test('conteúdo do portfólio renderiza igual no app claro e no escuro @smoke', async ({
    page,
  }) => {
    const owner = await createConfirmedUser('tema');
    await seedPortfolio(owner);

    await page.goto(`/${owner.username}`);
    const badge = page.getByRole('link', { name: /feito com myportfy/i });
    await expect(badge).toBeVisible();
    await expect(badge).toHaveAttribute('href', '/');
    const light = await readColors(page);
    // Valores da paleta do dono (padrão), não os do tema do app.
    expect(light.cardBackground).toBe('rgb(252, 252, 252)');
    expect(light.cardBorder).toBe('rgb(216, 226, 220)');
    expect(light.captionColor).toBe('rgb(47, 46, 65)');
    expect(light.ctaColor).toBe('rgb(16, 21, 34)');
    expect(light.contactBorder).toBe('rgb(216, 226, 220)');
    expect(light.heroArtSrc).not.toBeNull();
    expect(light.heroArtSrc).not.toContain('-dark');
    expect(light.heroArtFilter).toContain('drop-shadow');
    // Selo no tom claro do template, com a paleta clara do produto.
    expect(light.badgeBackground).toBe('rgb(255, 255, 255)');
    expect(light.badgeBorder).toBe('rgb(216, 226, 220)');
    expect(light.badgeColor).toBe('rgb(71, 83, 107)');
    expect(light.badgeHref).toBe('/');

    await page.evaluate(() =>
      window.localStorage.setItem('myportfy:theme-mode', 'dark'),
    );
    await page.reload();
    const dark = await readColors(page);

    // No escuro o app muda; o portfólio, não (#936).
    expect(dark).toEqual(light);
  });
});
