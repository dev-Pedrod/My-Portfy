import { expect, test, type Page } from '@playwright/test';

import { applySession, createConfirmedUser } from './helpers';

/**
 * Rodapé estilo GitHub (#915): faixa baixa com links de texto
 * centralizados e a assinatura com o glifo da marca + "© <ano>
 * My-Portfy" — sem a frase de direitos reservados. Aparece na Home
 * pública e no shell da conta (Editar perfil e Configurações), e em
 * nenhum outro lugar. Termos de Uso e Privacidade já são links pras
 * rotas futuras (/termos e /privacidade): até as páginas existirem,
 * caem no 404 padrão — o que esta jornada fixa é o href.
 */
const FOOTER_LINKS: Array<{ name: string; href: string }> = [
  { name: 'Início', href: '/' },
  { name: 'Modelos', href: '/#templates' },
  { name: 'Termos de Uso', href: '/termos' },
  { name: 'Privacidade', href: '/privacidade' },
  { name: 'Entrar', href: '/signin' },
  { name: 'Criar conta', href: '/signup' },
];

async function expectFooterLinks(page: Page) {
  const footerNav = page.getByRole('navigation', { name: 'Rodapé' });
  await footerNav.scrollIntoViewIfNeeded();
  for (const { name, href } of FOOTER_LINKS) {
    await expect(footerNav.getByRole('link', { name })).toHaveAttribute(
      'href',
      href,
    );
  }
  await expect(
    page.getByText(`© ${new Date().getFullYear()} My-Portfy`),
  ).toBeVisible();
  await expect(page.getByText(/direitos reservados/i)).toHaveCount(0);
}

test.describe('rodapé na home pública', () => {
  // A home da jornada é a do visitante: sem a sessão salva do setup.
  test.use({ storageState: { cookies: [], origins: [] } });

  test('links do rodapé e assinatura na home @smoke', async ({ page }) => {
    await page.goto('/');
    await expectFooterLinks(page);

    // Jornada de verdade: o link Entrar do rodapé leva ao login.
    const footerNav = page.getByRole('navigation', { name: 'Rodapé' });
    await footerNav.getByRole('link', { name: 'Entrar' }).click();
    await expect(page).toHaveURL(/\/signin$/);
  });
});

test.describe('rodapé no shell da conta', () => {
  test('rodapé presente nas configurações', async ({ page }) => {
    // Usuário próprio (padrão da suíte): a jornada não disputa a
    // família de refresh tokens do semente com os projetos paralelos.
    const user = await createConfirmedUser('footer');
    await applySession(page, user);
    await page.goto('/settings');
    await expect(page.getByRole('navigation', { name: 'Rodapé' })).toBeVisible({
      timeout: 30_000,
    });
    await expectFooterLinks(page);
  });
});
