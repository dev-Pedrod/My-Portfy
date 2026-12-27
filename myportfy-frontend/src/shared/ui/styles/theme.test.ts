import { describe, expect, it } from 'vitest';

import { darkTheme, theme } from './theme';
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
