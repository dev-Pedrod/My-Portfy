import styled, { css } from 'styled-components';

/* ---------- Canvas do portfólio ---------- */

export const Portfolio = styled.div`
  font-family: var(--pf-body, 'Open Sans', sans-serif);
  color: var(--pf-text, #2f2e41);
  background: var(--pf-bg, #fcfcfc);
  min-height: 100%;

  &[data-landing='true'] {
    min-height: 100svh;
  }

  &[data-landing='true'] .pf-hero {
    min-height: calc(100svh - 6.9rem);
    display: flex;
    align-items: center;
  }

  &[data-hero-align='center'] .pf-hero {
    text-align: center;
  }

  &[data-hero-align='center'] .pf-hero-grid {
    grid-template-columns: minmax(0, 1fr);
    justify-items: center;
  }

  &[data-hero-align='center'] .pf-hero p {
    margin-inline: auto;
  }

  &[data-hero-align='center'] .pf-hero-actions {
    justify-content: center;
  }

  &[data-hero-align='center'] .pf-hero-art {
    width: min(52rem, 100%);
  }

  &[data-button-style='outline'] .pf-cta {
    background: transparent;
    border-color: var(--pf-button, var(--pf-accent, #5cebae));
    color: var(--pf-heading-color, #101522);
  }

  &[data-button-style='soft'] .pf-cta {
    background: color-mix(in srgb, var(--pf-button, #5cebae) 28%, transparent);
    color: var(--pf-heading-color, #101522);
  }
  /* Texto longo sem espaços (headline/bio/títulos) quebra em vez de
     esticar o canvas e empurrar o resto para fora da tela (#57). */
  overflow-wrap: anywhere;
  word-break: break-word;

  h1,
  h2,
  h3 {
    font-family: var(--pf-heading, 'Montserrat', sans-serif);
    color: var(--pf-heading-color, #101522);
    overflow-wrap: anywhere;
    word-break: break-word;
  }

  p,
  li,
  span,
  strong {
    overflow-wrap: anywhere;
    word-break: break-word;
  }
`;

export const PortfolioNav = styled.nav`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 1.2rem 2.4rem;
    padding-block: 1.2rem;
    padding-inline: max(3.2rem, calc((100% - var(--pf-container, 112rem)) / 2));

    @media ${theme.media.lteMedium} {
      flex-wrap: nowrap;
      gap: 1.2rem;
      padding-inline: 2rem;

      .brand {
        min-width: 0;
        overflow: hidden;
        white-space: nowrap;
        gap: 0.8rem;
        font-size: 1.35rem;
      }

      .pf-cta {
        flex-shrink: 0;
        margin-left: auto;
        padding: 0 1.4rem;
        font-size: 1.35rem;
        white-space: nowrap;
      }
    }
    border-bottom: 0.1rem solid ${theme.colors.border};
    background: var(--pf-bg, ${theme.colors.surface});
    color: var(--pf-heading-color, ${theme.colors.navy});

    &[data-logo-align='center'] .brand {
      margin-inline: auto;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 1rem;
      font-family: var(--pf-heading, 'Montserrat', sans-serif);
      font-weight: 800;
      font-size: 1.6rem;
    }

    .links {
      display: flex;
      gap: 2rem;
      margin-left: auto;

      a {
        display: inline-flex;
        align-items: center;
        min-height: 4.4rem;
        font-size: 1.45rem;
        font-weight: 600;
        color: var(--pf-heading-color, ${theme.colors.navy});
        text-decoration: none;
        cursor: pointer;

        &:hover {
          color: var(--pf-accent, ${theme.colors.mintDark});
          text-decoration: underline;
        }

        &:focus-visible {
          outline: 0.2rem solid ${theme.colors.mintDark};
          outline-offset: 0.3rem;
          border-radius: 0.4rem;
        }
      }

      @media ${theme.media.lteMedium} {
        display: none;
      }
    }

    /* No editor a navbar continua editável no mobile: os itens
       descem para uma linha própria em vez de sumirem. */
    &[data-editing='true'] {
      .brand {
        min-width: 0;
        flex-wrap: wrap;
      }

      .inline-logo-text {
        min-height: 3.6rem;
        padding-inline: 0.2rem;
      }

      span.inline-logo-text input {
        width: 12rem;
      }

      @media ${theme.media.lteMedium} {
        flex-wrap: wrap;

        .links {
          display: flex;
          flex-wrap: wrap;
          order: 3;
          width: 100%;
          margin-left: 0;
          gap: 0.4rem 1.2rem;
        }
      }
    }
  `}
`;

export const Avatar = styled.span`
  ${({ theme }) => css`
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 3.6rem;
    height: 3.6rem;
    border-radius: var(--pf-button-radius, 50%);
    background: var(--pf-logo, var(--pf-accent, ${theme.colors.mintStrong}));
    color: var(--pf-button-text, ${theme.colors.navy});
    font-size: 1.35rem;
    font-weight: 800;
  `}
`;

export const LogoImage = styled.img`
  display: block;
  width: auto;
  max-width: 22rem;
  object-fit: contain;
`;

export const LogoPreview = styled.div`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 7.2rem;
    padding: 1.2rem;
    border: 0.1rem dashed ${theme.colors.border};
    border-radius: 1.2rem;
    background: var(--pf-bg, ${theme.colors.surface});

    img {
      display: block;
      width: auto;
      max-width: 100%;
      object-fit: contain;
    }
  `}
`;

const hireCss = css`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    min-height: 4.4rem;
    margin-left: auto;
    padding: 0 2rem;
    border: 0.2rem solid transparent;
    border-radius: var(--pf-button-radius, ${theme.radii.pill});
    background: var(--pf-button, var(--pf-accent, ${theme.colors.mintStrong}));
    color: var(--pf-button-text, ${theme.colors.navy});
    font-family: var(--pf-heading, 'Montserrat', sans-serif);
    font-size: 1.45rem;
    font-weight: 700;
    text-decoration: none;
    cursor: pointer;

    &:focus-visible {
      outline: 0.2rem solid ${theme.colors.mintDark};
      outline-offset: 0.3rem;
    }
  `}
`;

export const HireButton = styled.button`
  ${hireCss}
`;

export const HireLink = styled.a`
  ${hireCss}
`;
