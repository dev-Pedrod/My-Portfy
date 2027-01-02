import { defineConfig, devices } from '@playwright/test';

/**
 * Smoke pós-publicação (#630): roda contra o ambiente dev REAL
 * (front publicado × API publicada), nunca contra a stack local.
 * Pega a combinação que o CI por PR não exercita — back novo com
 * front antigo e vice-versa na janela de deploy —, que foi a causa
 * da tela branca de 24/12. Ver docs/e2e.md.
 *
 * Uso: npx playwright test -c playwright.live.config.ts
 * Jornadas autenticadas só rodam com SMOKE_USERNAME/SMOKE_PASSWORD
 * no ambiente (conta dedicada de smoke, nunca a do João).
 */
const baseURL =
  process.env.SMOKE_BASE_URL ?? 'https://dev-myportfy.netlify.app';

export default defineConfig({
  testDir: './e2e-live',
  fullyParallel: false,
  forbidOnly: true,
  // Um retry absorve o cold start do plano gratuito; falhar duas
  // vezes seguidas é falha de verdade e o monitoramento alerta.
  retries: 1,
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 30_000 },
  reporter: [
    ['list'],
    ['json', { outputFile: 'test-results/smoke-live.json' }],
  ],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
  },
  projects: [
    { name: 'live-desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'live-mobile', use: { ...devices['Pixel 7'] } },
  ],
});
