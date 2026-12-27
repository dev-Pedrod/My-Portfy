import { createGlobalStyle, css } from 'styled-components';

export const GlobalStyles = createGlobalStyle`
  ${({ theme }) => css`
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      scroll-behavior: smooth;
    }

    html {
      font-size: 62.5%;
    }

    body {
      overflow-x: hidden;
      background: ${theme.colors.background};
      color: ${theme.colors.text};
      font-family: ${theme.font.family.body};
      font-size: ${theme.font.sizes.xsmall};
      line-height: 1.5;
      -webkit-font-smoothing: antialiased;
    }

    /* Respiro inferior quando a barra de navegação do celular está
       presente (#542): o conteúdo não fica escondido atrás dela. */
    @media ${theme.media.lteMedium} {
      body.mp-has-bottom-nav {
        padding-bottom: calc(5.6rem + env(safe-area-inset-bottom));
      }
    }

    h1,
    h2,
    h3,
    h4,
    h5,
    h6 {
      font-family: ${theme.font.family.heading};
      color: ${theme.colors.navy};
      line-height: 1.2;
    }

    a {
      color: ${theme.colors.mintDark};
    }

    button,
    input,
    select,
    textarea {
      font-family: inherit;
    }

    /* iOS dá zoom automático ao focar campo com fonte menor que
       16px — e não desfaz ao sair do campo. Em aparelho de toque,
       todo campo editável tem pelo menos 16px (#692). O !important
       é necessário porque a classe do componente vence o seletor
       de elemento; travar o zoom da página (maximum-scale no
       viewport) não é opção, pois prejudica a acessibilidade. */
    @media (pointer: coarse) {
      input,
      select,
      textarea {
        font-size: 1.6rem !important;
      }
    }

    /* Campos (input/textarea/select) indicam o foco na borda do
       wrapper ou na própria borda; o anel global aqui criaria uma
       segunda borda interna ao redor do texto. */
    :focus-visible:not(input):not(textarea):not(select) {
      outline: 0.3rem solid ${theme.colors.focusRing};
      outline-offset: 0.2rem;
    }

    ::selection {
      background: ${theme.colors.mint};
      color: ${theme.colors.navy};
    }

    ::-webkit-scrollbar {
      width: 1rem;
    }

    ::-webkit-scrollbar-track {
      background: ${theme.colors.background};
    }

    ::-webkit-scrollbar-thumb {
      background: ${theme.colors.neutral};
      border-radius: ${theme.radii.pill};
    }

    ::-webkit-scrollbar-thumb:hover {
      background: ${theme.colors.mintStrong};
    }

    /* Controles nativos (radio/checkbox) no verde do produto, o mesmo
       accent-color que os componentes já usam pontualmente. */
    input[type='checkbox'],
    input[type='radio'] {
      accent-color: ${theme.colors.mintDark};
    }

    /* Autofill do navegador acompanha o tema: sem o fundo branco/
       amarelo padrão sobre o campo. */
    input:-webkit-autofill,
    input:-webkit-autofill:hover,
    input:-webkit-autofill:focus {
      -webkit-text-fill-color: ${theme.colors.text};
      -webkit-box-shadow: 0 0 0 100rem ${theme.colors.surface} inset;
      caret-color: ${theme.colors.text};
      transition: background-color 9999s ease-in-out 0s;
    }

    /* Toasts (Sonner) na identidade menta/navy, canto inferior. */
    [data-sonner-toaster] {
      --width: min(38rem, calc(100vw - 3.2rem));
      font-family: ${theme.font.family.body};
      z-index: 1000;
    }

    [data-sonner-toaster] [data-sonner-toast][data-styled='true'] {
      align-items: center;
      gap: 1rem;
      padding: 1.4rem 1.6rem;
      border: 0.2rem solid ${theme.colors.border};
      border-left: 0.8rem solid ${theme.colors.mintDark};
      border-radius: ${theme.radii.medium};
      background: ${theme.colors.surface};
      color: ${theme.colors.navy};
      box-shadow: ${theme.shadows.cardHover};
      font-size: 1.5rem;
      line-height: 1.45;
    }

    [data-sonner-toaster]
      [data-sonner-toast][data-styled='true'][data-type='error'] {
      border-left-color: ${theme.colors.crimson};
    }

    [data-sonner-toaster] [data-sonner-toast][data-styled='true'] [data-icon] {
      color: ${theme.colors.mintDark};
    }

    [data-sonner-toaster]
      [data-sonner-toast][data-styled='true'][data-type='error']
      [data-icon] {
      color: ${theme.colors.crimson};
    }

    [data-sonner-toaster]
      [data-sonner-toast][data-styled='true']
      [data-close-button] {
      width: 3.2rem !important;
      height: 3.2rem !important;
      border: 0.1rem solid ${theme.colors.border};
      background: ${theme.colors.surface};
      color: ${theme.colors.textMuted};
    }

    [data-sonner-toaster]
      [data-sonner-toast][data-styled='true']
      [data-close-button]:hover {
      background: ${theme.colors.mintSoft};
      color: ${theme.colors.navy};
    }

    @media (prefers-reduced-motion: reduce) {
      *,
      *::before,
      *::after {
        animation-duration: 0.01ms !important;
        animation-iteration-count: 1 !important;
        scroll-behavior: auto !important;
        transition-duration: 0.01ms !important;
      }
    }
  `}
`;
