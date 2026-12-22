import { expect, type Page, type TestInfo } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Regressão visual das telas-chave. As baselines ficam em
 * e2e/visual-baselines/<projeto>-<tela>.png.b64 (PNG em base64, texto
 * versionável) e a comparação é pixel a pixel com tolerância para
 * antialiasing de fonte. Atualizar de propósito:
 *   UPDATE_VISUAL_BASELINES=1 npm run e2e -- e2e/visual.spec.ts
 * e revisar o diff antes de commitar (docs/e2e.md).
 */
const BASELINE_DIR = join(process.cwd(), 'e2e', 'visual-baselines');
const MAX_DIFF_RATIO = 0.015;

export async function expectVisualBaseline(
  page: Page,
  testInfo: TestInfo,
  name: string,
): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  const screenshot = await page.screenshot({ animations: 'disabled' });
  const baselinePath = join(
    BASELINE_DIR,
    `${testInfo.project.name}-${name}.png.b64`,
  );

  if (
    process.env.UPDATE_VISUAL_BASELINES === '1' ||
    !existsSync(baselinePath)
  ) {
    if (process.env.CI && !process.env.UPDATE_VISUAL_BASELINES) {
      throw new Error(
        `baseline visual ausente: ${baselinePath}. Gere com UPDATE_VISUAL_BASELINES=1 e commite.`,
      );
    }
    mkdirSync(BASELINE_DIR, { recursive: true });
    writeFileSync(baselinePath, screenshot.toString('base64'));
    return;
  }

  const baseline = PNG.sync.read(
    Buffer.from(readFileSync(baselinePath, 'utf8'), 'base64'),
  );
  const current = PNG.sync.read(screenshot);
  expect(
    { width: current.width, height: current.height },
    `dimensão da tela ${name} mudou`,
  ).toEqual({ width: baseline.width, height: baseline.height });

  const diff = new PNG({ width: baseline.width, height: baseline.height });
  const diffPixels = pixelmatch(
    baseline.data,
    current.data,
    diff.data,
    baseline.width,
    baseline.height,
    { threshold: 0.2 },
  );
  const ratio = diffPixels / (baseline.width * baseline.height);
  if (ratio > MAX_DIFF_RATIO) {
    await testInfo.attach(`visual-diff-${name}`, {
      body: PNG.sync.write(diff),
      contentType: 'image/png',
    });
    await testInfo.attach(`visual-current-${name}`, {
      body: screenshot,
      contentType: 'image/png',
    });
  }
  expect(
    ratio,
    `regressão visual em ${name}: ${(ratio * 100).toFixed(2)}% dos pixels mudaram (teto ${(MAX_DIFF_RATIO * 100).toFixed(1)}%)`,
  ).toBeLessThanOrEqual(MAX_DIFF_RATIO);
}

/** Axe nas páginas principais: nenhuma violação crítica. */
export async function expectNoCriticalAxeViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).analyze();
  const critical = results.violations.filter(
    (violation) => violation.impact === 'critical',
  );
  expect(
    critical.map((violation) => `${violation.id}: ${violation.help}`),
    'violações críticas de acessibilidade (axe)',
  ).toEqual([]);
}
