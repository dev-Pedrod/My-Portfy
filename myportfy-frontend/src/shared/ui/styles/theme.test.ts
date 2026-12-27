import { describe, expect, it } from 'vitest';

import { darkTheme, theme } from './theme';
import loginStyles from '../../../features/auth/components/Login/styles.ts?raw';
import postDetailModalStyles from '../../../features/feed/components/PostDetailModal/styles.ts?raw';
import postCardStyles from '../../../features/feed/components/PostComponent/styles.ts?raw';
import topCommentPreviewSource from '../../../features/engagement/components/TopCommentPreview/index.tsx?raw';

/**
 * Botão de fechar sobre mídia (#922): o disco é claro nos dois
 * temas (fundo sobre foto não inverte), então o glifo precisa ser
 * escuro fixo nos dois. Usar `navy` no glifo quebrava no escuro:
 * lá `navy` é a cor de texto (#EEF3F1) — branco sobre branco e o
 * X sumia no modal de detalhe do post.
 */
describe('media close button colors (#922)', () => {
  it('foreground is the fixed identity navy in both themes', () => {
    expect(theme.colors.mediaCloseForeground).toBe('#101522');
    expect(darkTheme.colors.mediaCloseForeground).toBe('#101522');
  });

  it('background/foreground pair is identical in both themes', () => {
    expect(darkTheme.colors.mediaCloseBackground).toBe(
      theme.colors.mediaCloseBackground,
    );
    expect(darkTheme.colors.mediaCloseForeground).toBe(
      theme.colors.mediaCloseForeground,
    );
  });

  it('post detail close button paints the glyph with the media close foreground', () => {
    expect(postDetailModalStyles).toContain(
      'background: ${theme.colors.mediaCloseBackground}',
    );
    expect(postDetailModalStyles).toContain(
      'color: ${theme.colors.mediaCloseForeground}',
    );
  });
});

/**
 * Superfícies do feed no tema escuro (#934): a caixa do comentário
 * em destaque usava o fundo da página (#0D1220), dois degraus
 * abaixo da div do post (#161E30) — escura demais; e a faixa da
 * moldura da foto usava o mesmo fundo da página, destoando da div.
 * A caixa ganha o degrau intermediário `surfaceSunken` e a moldura
 * passa a usar a própria `surface`, fundindo-se à div nos dois
 * temas. No claro nada muda de cor: `surfaceSunken` vale o fundo
 * atual da caixa e a moldura só perde o filete sutil.
 */
describe('dark feed surfaces (#934)', () => {
  it('surfaceSunken is the page background in light and one step below surface in dark', () => {
    expect(theme.colors.surfaceSunken).toBe('#FCFCFC');
    expect(darkTheme.colors.surfaceSunken).toBe('#121A2C');
  });

  it('top comment preview paints its box with surfaceSunken', () => {
    expect(topCommentPreviewSource).toContain(
      'background: ${theme.colors.surfaceSunken}',
    );
    expect(topCommentPreviewSource).not.toContain(
      'background: ${theme.colors.background}',
    );
  });

  it('feed cover paints the uncovered band with surface', () => {
    expect(postCardStyles).toContain('background: ${theme.colors.surface}');
    expect(postCardStyles).not.toContain(
      'background: ${theme.colors.background}',
    );
  });
});

type Rgb = [number, number, number];

function hexToRgb(hex: string): Rgb {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

function mixColors(foreground: Rgb, background: Rgb, weight: number): Rgb {
  return [
    foreground[0] * weight + background[0] * (1 - weight),
    foreground[1] * weight + background[1] * (1 - weight),
    foreground[2] * weight + background[2] * (1 - weight),
  ];
}

function relativeLuminance([red, green, blue]: Rgb): number {
  const linearize = (channel: number) => {
    const srgb = channel / 255;
    return srgb <= 0.03928
      ? srgb / 12.92
      : Math.pow((srgb + 0.055) / 1.055, 2.4);
  };
  return (
    0.2126 * linearize(red) +
    0.7152 * linearize(green) +
    0.0722 * linearize(blue)
  );
}

function contrastRatio(first: Rgb, second: Rgb): number {
  const [lighter, darker] = [
    relativeLuminance(first),
    relativeLuminance(second),
  ].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Caixa de erro do login (#908): o fundo misturava o `crimson` com o
 * branco puro literal — era o último literal de cor em `src` fora das
 * exclusões da #872. No claro a combinação era correta, mas no escuro
 * o texto `crimsonDark` (#FF8FA3, rosa claro pensado para fundo
 * escuro) caía sobre o fundo ~93% branco da mistura: contraste
 * ≈2:1, ilegível. A mistura passa a ser com a `surface` do tema
 * vigente: no claro ela vale #FFFFFF (a caixa renderiza exatamente
 * como antes) e no escuro o fundo escurece junto do tema.
 */
describe('login error box (#908)', () => {
  it('mixes the background with the theme surface, with no color literal left', () => {
    const declarations = loginStyles.replace(/\s+/g, ' ');
    expect(declarations).toContain(
      'color-mix( in srgb, ${theme.colors.crimson} 7%, ${theme.colors.surface} )',
    );
    expect(loginStyles).not.toContain('white');
  });

  it('light surface is pure white, so the light box renders exactly as before', () => {
    expect(theme.colors.surface).toBe('#FFFFFF');
    expect(darkTheme.colors.surface).toBe('#161E30');
  });

  it('error text stays legible on the mixed background in both themes', () => {
    for (const activeTheme of [theme, darkTheme]) {
      const background = mixColors(
        hexToRgb(activeTheme.colors.crimson),
        hexToRgb(activeTheme.colors.surface),
        0.07,
      );
      expect(
        contrastRatio(hexToRgb(activeTheme.colors.crimsonDark), background),
      ).toBeGreaterThanOrEqual(4.5);
    }
  });
});
