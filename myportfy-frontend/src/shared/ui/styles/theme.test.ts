import { describe, expect, it } from 'vitest';

import { darkTheme, theme } from './theme';
import postDetailModalStyles from '../../../features/feed/components/PostDetailModal/styles.ts?raw';
import postCardStyles from '../../../features/feed/components/PostComponent/styles.ts?raw';
import topCommentPreviewSource from '../../../features/engagement/components/TopCommentPreview/index.tsx?raw';
import fileDropStyles from '../FileDrop/styles.ts?raw';
import wizardStyles from '../../../features/auth/components/SignupComponent/wizard-styles.ts?raw';
import confettiSource from '../../../features/auth/components/SignupComponent/Confetti.tsx?raw';
import updatePasswordSource from '../../../features/auth/components/UpdatePassword/index.tsx?raw';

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

/**
 * Superfícies que escaparam do tema escuro (#909): o véu do
 * FileDrop, o confete e o anel do cadastro e a borda de "senha
 * válida" do UpdatePassword liam o `theme` estático — sempre o
 * claro. Tematizados pelo tema vigente, o claro fica
 * pixel-idêntico (mesmos tokens) e o escuro usa os valores
 * escuros dos mesmos papéis. (O quinto ponto da issue, o widget
 * do Turnstile, foi corrigido no PR #929.) O comportamento nos
 * dois temas é provado no CSS gerado em `theme-escapes.test.tsx`.
 */
describe('dark theme escapes (#909)', () => {
  it('tokens the escaped surfaces consume carry the dark values', () => {
    expect(theme.colors.mintSoft).toBe('#E4FBF1');
    expect(darkTheme.colors.mintSoft).toBe('#143327');
    expect(theme.colors.navy).toBe('#101522');
    expect(darkTheme.colors.navy).toBe('#EEF3F1');
    expect(theme.colors.mint).toBe('#A0F3D0');
    expect(darkTheme.colors.mint).toBe('#5A9E85');
    expect(theme.colors.mintStrong).toBe('#5CEBAE');
    expect(darkTheme.colors.mintStrong).toBe('#8FC3AB');
    expect(theme.colors.mintDark).toBe('#0E7A4F');
    expect(darkTheme.colors.mintDark).toBe('#8FC3AB');
    expect(theme.colors.pulseMint).toBe('rgba(92, 235, 174, 0.55)');
    expect(darkTheme.colors.pulseMint).toBe('rgba(90, 158, 133, 0.55)');
    expect(theme.colors.pulseMintFade).toBe('rgba(92, 235, 174, 0)');
    expect(darkTheme.colors.pulseMintFade).toBe('rgba(90, 158, 133, 0)');
    expect(darkTheme.colors.crimson).toBe(theme.colors.crimson);
  });

  it('file drop veil is painted from the active theme', () => {
    expect(fileDropStyles).toContain('({ theme }) =>');
    expect(fileDropStyles).toContain('background: ${theme.colors.mintSoft}E6');
    expect(fileDropStyles).toContain(
      'border: 0.2rem dashed ${theme.colors.mintStrong}',
    );
    expect(fileDropStyles).toContain('color: ${theme.colors.navy}');
    expect(fileDropStyles).not.toContain("from '../styles/theme'");
  });

  it('signup confetti colors come from the active theme', () => {
    expect(confettiSource).toContain('useTheme()');
    expect(confettiSource).toContain('theme.colors.navy');
    expect(confettiSource).not.toContain('shared/ui/styles/theme');
  });

  it('signup ring keyframes are born inside PulseWrap with the active theme', () => {
    expect(wizardStyles).not.toContain('shared/ui/styles/theme');
    expect(wizardStyles.indexOf('${theme.colors.pulseMint}')).toBeGreaterThan(
      wizardStyles.indexOf('export const PulseWrap'),
    );
    expect(
      wizardStyles.indexOf('${theme.colors.pulseMintFade}'),
    ).toBeGreaterThan(wizardStyles.indexOf('export const PulseWrap'));
  });

  it('update password valid border comes from the active theme', () => {
    expect(updatePasswordSource).toContain('useTheme()');
    expect(updatePasswordSource).toContain('theme.colors.mintDark');
    expect(updatePasswordSource).not.toContain('shared/ui/styles/theme');
  });
});
