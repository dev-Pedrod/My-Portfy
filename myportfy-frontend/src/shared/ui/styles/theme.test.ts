import { describe, expect, it } from 'vitest';

import { darkTheme, theme } from './theme';
import loginStyles from '../../../features/auth/components/Login/styles.ts?raw';
import postDetailModalStyles from '../../../features/feed/components/PostDetailModal/styles.ts?raw';
import postCardStyles from '../../../features/feed/components/PostComponent/styles.ts?raw';
import topCommentPreviewSource from '../../../features/engagement/components/TopCommentPreview/index.tsx?raw';
import postCommentsStyles from '../../../features/engagement/components/PostComments/styles.ts?raw';
import fileDropStyles from '../FileDrop/styles.ts?raw';
import wizardStyles from '../../../features/auth/components/SignupComponent/wizard-styles.ts?raw';
import confettiSource from '../../../features/auth/components/SignupComponent/Confetti.tsx?raw';
import updatePasswordSource from '../../../features/auth/components/UpdatePassword/index.tsx?raw';
import footerStyles from '../Footer/styles.ts?raw';

/**
 * Fechar do post aberto (#1037, substituindo a guarda da #922):
 * o disco claro flutuante sobre a foto saiu — no celular quem
 * fecha é a seta da top bar e no desktop é um X simples sobre a
 * superfície do cartão. Sem disco, o glifo usa a cor de texto do
 * tema (`navy`, que inverte certo nos dois temas sobre a
 * superfície) e os tokens `mediaClose*` saíram com o único
 * consumidor que tinham.
 */
describe('post detail close button (#1037)', () => {
  it('paints the glyph with the theme text color and no media disc', () => {
    expect(postDetailModalStyles).toContain('color: ${theme.colors.navy}');
    expect(postDetailModalStyles).not.toContain('mediaClose');
  });

  it('the media close tokens are gone from both themes', () => {
    expect(theme.colors).not.toHaveProperty('mediaCloseBackground');
    expect(theme.colors).not.toHaveProperty('mediaCloseForeground');
    expect(darkTheme.colors).not.toHaveProperty('mediaCloseBackground');
    expect(darkTheme.colors).not.toHaveProperty('mediaCloseForeground');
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
    // A asserção é sobre o bloco do Cover: o palco do post aberto
    // em duas colunas (#1109), no mesmo arquivo, usa o fundo da
    // página de propósito — ele é o palco da foto, não a faixa
    // descoberta da capa do feed.
    const coverBlock =
      postCardStyles.match(/export const Cover[\s\S]*?`;/m)?.[0] ?? '';
    expect(coverBlock).not.toContain('background: ${theme.colors.background}');
  });
});

/**
 * Bolha do comentário no post aberto (#975): ela pintava com o
 * fundo da página (`background`) — no claro #FCFCFC sobre a
 * superfície #FFFFFF, discreto; no escuro #0D1220 sobre #161E30,
 * quase preto e com destaque forte (print do João, 2026-12-27).
 * Passa ao mesmo degrau da prévia do feed (#934): `surfaceSunken`
 * — #121A2C no escuro e, no claro, o #FCFCFC de hoje
 * (pixel-idêntico). Raiz e resposta compartilham a bolha
 * (CommentBody usa o mesmo `Bubble`), então o bloco dela cobre
 * as duas. A asserção é sobre o bloco do `Bubble` porque a faixa
 * fixa do composer, no mesmo arquivo, usa o fundo da página de
 * propósito: ela cola nas bordas da seção, não é bolha.
 */
describe('dark comment bubble in the open post (#975)', () => {
  const bubbleBlock = postCommentsStyles.slice(
    postCommentsStyles.indexOf('export const Bubble'),
    postCommentsStyles.indexOf('export const Replies'),
  );

  it('bubble paints with surfaceSunken, not the page background', () => {
    expect(bubbleBlock).toContain('background: ${theme.colors.surfaceSunken}');
    expect(bubbleBlock).not.toContain('background: ${theme.colors.background}');
  });

  it('bubble tone stays the page background in light and sits one step below surface in dark', () => {
    expect(theme.colors.surfaceSunken).toBe('#FCFCFC');
    expect(theme.colors.surfaceSunken).toBe(theme.colors.background);
    expect(darkTheme.colors.surfaceSunken).toBe('#121A2C');
    expect(darkTheme.colors.surfaceSunken).not.toBe(
      darkTheme.colors.background,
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

/**
 * Rodapé estilo GitHub (#915): a faixa baixa pinta com o fundo da
 * própria página e uma borda superior fina, tudo em token — o
 * blocão navy saiu junto do token `footerBackground`, que só ele
 * usava. Links em `textMuted` com o sublinhado da casa no hover;
 * nenhum literal de cor pode voltar pros estilos do rodapé.
 */
describe('site footer (#915)', () => {
  it('band paints with the page background and a token top border', () => {
    expect(footerStyles).toContain(
      'background-color: ${theme.colors.background}',
    );
    expect(footerStyles).toContain(
      'border-top: 0.1rem solid ${theme.colors.border}',
    );
  });

  it('links are muted text with the house mint underline on hover/focus', () => {
    expect(footerStyles).toContain('color: ${theme.colors.textMuted}');
    expect(footerStyles).toContain(
      'text-decoration-color: ${theme.colors.mintDark}',
    );
  });

  it('footer styles carry no raw color literal', () => {
    expect(footerStyles).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(footerStyles).not.toMatch(/rgba?\(/);
  });

  it('the retired navy band token is gone from both themes', () => {
    expect(theme.colors).not.toHaveProperty('footerBackground');
    expect(darkTheme.colors).not.toHaveProperty('footerBackground');
  });
});
