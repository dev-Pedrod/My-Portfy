import { createGlobalStyle, css } from "styled-components";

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
      background: ${theme.colors.background};
      color: ${theme.colors.text};
      font-family: ${theme.font.family.body};
      font-size: ${theme.font.sizes.xsmall};
      line-height: 1.5;
      -webkit-font-smoothing: antialiased;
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
      background: ${theme.colors.Gray};
      border-radius: ${theme.radii.pill};
    }

    ::-webkit-scrollbar-thumb:hover {
      background: ${theme.colors.mintStrong};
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
