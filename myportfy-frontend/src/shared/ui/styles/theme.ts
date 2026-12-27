/**
 * Tokens da identidade visual do MyPortfy.
 *
 * Fundo claro, verde-menta como cor de destaque (fundo) e navy como
 * cor de texto. O menta puro (#A0F3D0 / #5CEBAE) não tem contraste
 * suficiente como texto sobre fundo claro, por isso texto e links
 * usam `mintDark` (#0E7A4F, contraste AA sobre branco/#FCFCFC) e o
 * texto sobre fundos em menta é sempre navy.
 */
export const theme = {
  colors: {
    // Identidade (nomes legados mantidos para os estilos existentes)
    primaryColor: '#A0F3D0',
    primaryColor_II: '#5CEBAE',
    secondaryColor: '#DC143C',
    darkBlue: '#101522',
    black: '#1B1B1B',
    white: '#FFFFFF',
    darkGray: '#595959',
    Gray: '#DDDDDD',
    mediumGray: '#EFEFEF',
    ligthGray: '#FCFCFC',

    // Tokens semânticos
    background: '#FCFCFC',
    surface: '#FFFFFF',
    text: '#101522',
    textMuted: '#47536B',
    mint: '#A0F3D0',
    mintStrong: '#5CEBAE',
    mintDark: '#0E7A4F',
    mintSoft: '#E4FBF1',
    navy: '#101522',
    crimson: '#DC143C',
    crimsonDark: '#A80E2E',
    border: '#D8E2DC',
    focusRing: '#0E7A4F',
    disabledBackground: '#E7ECE9',
    disabledText: '#6B7686',

    // Texto (papéis que viviam em literais/tokens legados)
    textStrong: '#1B1B1B',
    textSecondary: '#595959',
    textSubtle: '#5B6478',
    placeholder: '#8A93A6',
    slate: '#2F2E41',
    errorText: '#B00020',
    inlineErrorText: '#B01030',

    // Superfícies neutras e bordas
    surfaceMuted: '#EFEFEF',
    surfaceHoverSoft: '#F8F8F8',
    surfaceTint: '#EEF3F0',
    skeletonBase: '#EFEFEF',
    // Superfície rebaixada: um degrau só abaixo da `surface` —
    // a caixa do comentário em destaque sobre a div do post. No
    // claro vale o fundo da página (#FCFCFC sob o branco); no
    // escuro NÃO pode ser o fundo da página (#0D1220 sob #161E30
    // é salto de dois degraus — João, 2026-12-27), por isso o
    // darkTheme sobrescreve com um degrau intermediário.
    surfaceSunken: '#FCFCFC',
    neutral: '#DDDDDD',
    borderCool: '#D8DEE9',
    borderSoft: '#EDF1F5',
    navySurface: '#101522',
    footerBackground: '#101522',

    // Texto sobre preenchimento escuro/saturado e sobre mídia (foto)
    onMint: '#101522',
    onDark: '#FFFFFF',
    onDarkSoft: '#FCFCFC',
    onDarkDivider: 'rgba(255, 255, 255, 0.08)',
    onMedia: '#FFFFFF',
    onMediaDim: 'rgba(255, 255, 255, 0.45)',
    onMediaBadge: 'rgba(16, 21, 34, 0.72)',
    onMediaBadgeSoft: 'rgba(16, 21, 34, 0.78)',
    onMediaBadgeStrong: 'rgba(16, 21, 34, 0.82)',
    onMediaBadgeDeep: 'rgba(16, 21, 34, 0.85)',
    onMediaControl: 'rgba(30, 32, 38, 0.55)',
    onMediaControlHover: 'rgba(30, 32, 38, 0.75)',
    mediaCloseBackground: 'rgba(255, 255, 255, 0.94)',
    mediaCloseForeground: '#101522',

    // Véus (fundo de modal/diálogo/folha) e barra translúcida
    overlay: 'rgba(16, 21, 34, 0.55)',
    overlayLight: 'rgba(16, 21, 34, 0.45)',
    overlaySoft: 'rgba(16, 21, 34, 0.35)',
    overlayStrong: 'rgba(16, 21, 34, 0.62)',
    overlayBlack: 'rgba(0, 0, 0, 0.6)',
    chromeBackground: 'rgba(252, 252, 252, 0.92)',

    // Superfícies de estado (perigo/aviso/formulário)
    dangerSurface: '#FDECEC',
    dangerIconSurface: '#FDECEF',
    formErrorSurface: '#FFF5F7',
    warningSurface: '#FFF3CD',
    crimsonHover: '#B30F33',

    // Destaques pontuais
    coral: '#FF8A7A',
    amberDot: '#FFC24B',
    star: '#F5A623',
    strengthWeak: '#E8862A',
    strengthFair: '#D9A404',
    strengthTrack: '#E5E7EB',
    pulseMint: 'rgba(92, 235, 174, 0.55)',
    pulseMintFade: 'rgba(92, 235, 174, 0)',
    focusMintRing: 'rgba(92, 235, 174, 0.25)',
    mintWash: 'rgba(160, 243, 208, 0.35)',
    mintHighlight: 'rgba(160, 243, 208, 0.55)',

    // Manchas decorativas das telas de autenticação (Blobs e o wash
    // radial do Page): no claro são o menta da identidade.
    blob: '#A0F3D0',
    blobStrong: '#5CEBAE',
    pageWash: '#E4FBF1',

    // Elipse atrás da ilustração das telas de autenticação
    // (WelcomeArt do AuthLayout): o gradiente menta da identidade
    // (mintSoft → mint, os mesmos valores).
    welcomeArtFrom: '#E4FBF1',
    welcomeArtTo: '#A0F3D0',
  },
  font: {
    family: {
      // Títulos em Montserrat, texto corrido em Open Sans.
      default: "'Montserrat', sans-serif",
      secondary: "'Open Sans', sans-serif",
      heading: "'Montserrat', sans-serif",
      body: "'Open Sans', sans-serif",
    },
    sizes: {
      xxsmall: '1.3rem',
      xsmall: '1.6rem',
      small: '1.8rem',
      medium: '2.6rem',
      large: '3.2rem',
      xlarge: '4.0rem',
      xxlarge: '4.8rem',
      huge: '5.6rem',
      xhuge: '6.4rem',
    },
    weight: {
      normal: '400',
      medium: '500',
      semibold: '600',
      bold: '700',
    },
  },
  media: {
    lteMedium: '(max-width: 768px)',
  },
  spacings: {
    xxsmall: '1.2rem',
    xsmall: '1.4rem',
    small: '1.8rem',
    medium: '2.4rem',
    large: '3.2rem',
    xlarge: '4.0rem',
    xxlarge: '4.8rem',
    huge: '5.6rem',
    xhuge: '6.4rem',
  },
  radii: {
    small: '0.8rem',
    medium: '1.6rem',
    pill: '5rem',
  },
  shadows: {
    card: '0 0.2rem 1.2rem rgba(16, 21, 34, 0.08)',
    cardHover: '0 0.6rem 2rem rgba(16, 21, 34, 0.14)',
    focus: '0 0 0 0.35rem rgba(14, 122, 79, 0.28)',
    popover: '0 1.2rem 3.2rem rgba(16, 21, 34, 0.22)',
    dialog: '0 1.6rem 4rem rgba(16, 21, 34, 0.28)',
    dialogStrong: '0 1.6rem 4.8rem rgba(16, 21, 34, 0.35)',
    panelSoft: '0.3rem 0.3rem 0.5rem rgba(16, 21, 34, 0.08)',
    bottomBar: '0 0.4rem 1.2rem rgba(16, 21, 34, 0.25)',
    drawer: '-1.6rem 0 4rem rgba(16, 21, 34, 0.22)',
    menu: '0 16px 40px rgba(16, 21, 34, 0.18)',
    barSoft: '0 0.8rem 2.4rem rgba(16, 21, 34, 0.22)',
    onMediaDot:
      '0 0 0 0.1rem rgba(16, 21, 34, 0.16), 0 0.1rem 0.4rem rgba(16, 21, 34, 0.4)',
    mintGlow: '0 1rem 2.4rem rgba(92, 235, 174, 0.45)',
    portfolioCard: '0 0.8rem 2.4rem rgba(16, 21, 34, 0.28)',
    portfolioPanel: '0 0.2rem 0.8rem rgba(16, 21, 34, 0.12)',
    portfolioDrop: 'drop-shadow(0 1.6rem 2.4rem rgba(16, 21, 34, 0.18))',
    portfolioDropSmall: 'drop-shadow(0 1.2rem 1.8rem rgba(16, 21, 34, 0.18))',
  },
  // Alturas padronizadas de botões/inputs (ver button-styles.ts)
  controls: {
    small: '3.6rem',
    medium: '4.4rem',
    large: '5.2rem',
  },
  transitions: {
    fast: 'all 0.2s ease-in-out',
  },
};

export type AppTheme = typeof theme;

/**
 * Paleta escura: os MESMOS tokens do tema claro, com os valores
 * trocados pelo papel. A base é o navy da identidade aprofundado;
 * o carmesim não muda. A família menta muda SÓ aqui: o menta claro
 * do tema claro (#A0F3D0/#5CEBAE) sobre o navy fica claro/neon
 * demais, então no escuro ele é fechado e dessaturado. A
 * variante escolhida pelo João (2026-12-26) é a sálvia suave:
 * preenchimento (`mint`) em #5A9E85 (texto sobre ele segue navy:
 * `onMint` tem 5,8:1 sobre esse preenchimento); texto/link/foco
 * (`mintStrong`/`mintDark`/`focusRing`) em #8FC3AB, um degrau
 * acima do preenchimento, com 9,4:1 sobre o fundo e 8,4:1 sobre
 * a superfície. Tokens "sobre mídia" (selo, bolinha, controle
 * sobre foto) não mudam — foto é foto nos dois modos. `navy`
 * vira cor de primeiro plano (é o papel dele em ~190 usos de
 * texto); superfícies navy sólidas usam
 * `navySurface`/`footerBackground`, que continuam escuros.
 */
export const darkTheme: AppTheme = {
  ...theme,
  colors: {
    ...theme.colors,
    background: '#0D1220',
    surface: '#161E30',
    surfaceSunken: '#121A2C',
    surfaceMuted: '#1E293D',
    surfaceHoverSoft: '#1A2438',
    surfaceTint: '#182238',
    skeletonBase: '#232E47',
    neutral: '#2A364F',
    border: '#2A364F',
    borderCool: '#2A364F',
    borderSoft: '#232C42',
    navySurface: '#0A0E18',
    footerBackground: '#0A0E18',
    text: '#EEF3F1',
    textStrong: '#F4F7F6',
    textMuted: '#9AA7BC',
    textSecondary: '#A7B2C4',
    textSubtle: '#8B99B0',
    placeholder: '#71809A',
    slate: '#C9D2DE',
    navy: '#EEF3F1',
    primaryColor: '#5A9E85',
    primaryColor_II: '#8FC3AB',
    mint: '#5A9E85',
    mintStrong: '#8FC3AB',
    mintSoft: '#143327',
    mintDark: '#8FC3AB',
    focusRing: '#8FC3AB',
    pulseMint: 'rgba(90, 158, 133, 0.55)',
    pulseMintFade: 'rgba(90, 158, 133, 0)',
    focusMintRing: 'rgba(143, 195, 171, 0.25)',
    mintWash: 'rgba(90, 158, 133, 0.35)',
    mintHighlight: 'rgba(90, 158, 133, 0.55)',
    crimsonDark: '#FF8FA3',
    crimsonHover: '#C21837',
    dangerSurface: '#3A1620',
    dangerIconSurface: '#3A1620',
    formErrorSurface: '#33161D',
    warningSurface: '#3A3013',
    errorText: '#FF9EAA',
    inlineErrorText: '#FF9EAA',
    disabledBackground: '#232C42',
    disabledText: '#7C879C',
    strengthTrack: '#232C42',
    overlay: 'rgba(5, 8, 15, 0.62)',
    overlayLight: 'rgba(5, 8, 15, 0.5)',
    overlaySoft: 'rgba(5, 8, 15, 0.42)',
    overlayStrong: 'rgba(5, 8, 15, 0.7)',
    overlayBlack: 'rgba(0, 0, 0, 0.7)',
    chromeBackground: 'rgba(13, 18, 32, 0.92)',
    // Manchas/wash no escuro: tons navy da família do fundo, um
    // degrau MAIS CLAROS que ele (#0D1220) — halo tonal sutil e
    // visível, sem verde. (A versão um degrau mais escura,
    // #0A0E18/#080B14, ficou invisível no QA do João.)
    blob: '#1E293D',
    blobStrong: '#232E47',
    pageWash: '#161E30',
    // Elipse da autenticação no escuro: variante CLARA aplicada
    // (tons de superfície, um degrau acima do fundo #0D1220 —
    // a elipse vira um "palco" tonal da ilustração). A variante
    // ESCURA testada usava #0A0E18 → #080B14 (família das
    // manchas, um degrau abaixo do fundo).
    welcomeArtFrom: '#1E293D',
    welcomeArtTo: '#161E30',
  },
  shadows: {
    ...theme.shadows,
    card: '0 0.2rem 1.2rem rgba(0, 0, 0, 0.4)',
    cardHover: '0 0.6rem 2rem rgba(0, 0, 0, 0.5)',
    focus: '0 0 0 0.35rem rgba(143, 195, 171, 0.35)',
    mintGlow: '0 1rem 2.4rem rgba(90, 158, 133, 0.35)',
    popover: '0 1.2rem 3.2rem rgba(0, 0, 0, 0.45)',
    dialog: '0 1.6rem 4rem rgba(0, 0, 0, 0.5)',
    dialogStrong: '0 1.6rem 4.8rem rgba(0, 0, 0, 0.55)',
    panelSoft: '0.3rem 0.3rem 0.5rem rgba(0, 0, 0, 0.3)',
    bottomBar: '0 0.4rem 1.2rem rgba(0, 0, 0, 0.5)',
    drawer: '-1.6rem 0 4rem rgba(0, 0, 0, 0.45)',
    menu: '0 16px 40px rgba(0, 0, 0, 0.4)',
    barSoft: '0 0.8rem 2.4rem rgba(0, 0, 0, 0.45)',
    portfolioCard: '0 0.8rem 2.4rem rgba(0, 0, 0, 0.5)',
    portfolioPanel: '0 0.2rem 0.8rem rgba(0, 0, 0, 0.35)',
    portfolioDrop: 'drop-shadow(0 1.6rem 2.4rem rgba(0, 0, 0, 0.45))',
    portfolioDropSmall: 'drop-shadow(0 1.2rem 1.8rem rgba(0, 0, 0, 0.4))',
  },
};
