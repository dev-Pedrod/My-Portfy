import { defineConfig, devices } from '@playwright/test';

/**
 * Suíte E2E (issue #271). Roda contra a stack descartável do
 * docker-compose.e2e.yml (front + back + Postgres + Mailpit), nunca
 * contra o ambiente publicado. Ver docs/e2e.md.
 *
 * Dois ritmos: `--grep @smoke` em todo PR (orçamento de 5 min no job)
 * e a suíte completa no workflow noturno. Trace, screenshot e vídeo
 * só são guardados em falha.
 */
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
const authFile = 'e2e/.auth/user.json';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // Um retry no CI absorve soluço de infra; teste que só passa no
  // retry aparece como flaky no relatório e entra em quarentena
  // documentada (docs/e2e.md), nunca retry infinito.
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI
    ? [
        ['list'],
        // Annotations no check do GitHub: a falha aparece na página
        // do job sem precisar baixar artefato nem abrir o log inteiro.
        ['github'],
        ['html', { open: 'never' }],
        ['junit', { outputFile: 'test-results/junit.xml' }],
      ]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    {
      name: 'desktop-chromium',
      use: { ...devices['Desktop Chrome'], storageState: authFile },
      dependencies: ['setup'],
    },
    {
      name: 'mobile-chromium',
      use: { ...devices['Pixel 7'], storageState: authFile },
      dependencies: ['setup'],
    },
  ],
});
