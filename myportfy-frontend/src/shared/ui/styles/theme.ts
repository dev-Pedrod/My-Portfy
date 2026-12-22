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
