import styled, { css } from 'styled-components';

export const PortfolioSection = styled.section`
  ${({ theme }) => css`
    &[data-text-alignment='left'] {
      text-align: left;
    }

    &[data-text-alignment='center'] {
      text-align: center;

      p,
      .pf-text-box {
        margin-inline: auto;
      }

      .pf-align-flex {
        justify-content: center;
      }

      .pf-hero-actions {
        justify-content: center;
      }
    }

    &[data-text-alignment='right'] {
      text-align: right;

      p,
      .pf-text-box {
        margin-left: auto;
      }

      .pf-align-flex {
        justify-content: flex-end;
      }

      .pf-hero-actions {
        justify-content: flex-end;
      }
    }

    &[data-text-alignment='justify'] {
      text-align: justify;
      hyphens: auto;
    }

    &[data-text-alignment] > div {
      text-align: inherit;
    }

    &[data-title-alignment='left'] h1,
    &[data-title-alignment='left'] h2 {
      text-align: left;
    }

    &[data-title-alignment='center'] h1,
    &[data-title-alignment='center'] h2 {
      text-align: center;
    }

    &[data-title-alignment='right'] h1,
    &[data-title-alignment='right'] h2 {
      text-align: right;
    }

    &[data-title-alignment='justify'] h1,
    &[data-title-alignment='justify'] h2 {
      text-align: justify;
    }

    /* Largura da caixa de título (% da seção, slider 40–100 no
       editor); sem a variável, 100% = visual atual. A caixa é
       posicionada pelo alinhamento do título. */
    h1,
    h2 {
      max-width: var(--pf-title-width, 100%);
    }

    &[data-title-alignment='center'] h1,
    &[data-title-alignment='center'] h2 {
      margin-inline: auto;
    }

    &[data-title-alignment='right'] h1,
    &[data-title-alignment='right'] h2 {
      margin-left: auto;
    }

    padding-block: var(--pf-spacing, 4.8rem);
    padding-inline: max(3.2rem, calc((100% - var(--pf-container, 112rem)) / 2));
    scroll-margin-top: 8rem;
    width: 100%;

    @media ${theme.media.lteMedium} {
      padding-block: calc(var(--pf-spacing, 4.8rem) * 0.7);
      padding-inline: 2rem;
    }
  `}
`;

export const HeroGrid = styled.div`
  ${({ theme }) => css`
    display: grid;
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
    align-items: center;
    gap: 3.2rem;

    > div {
      min-width: 0;
    }

    @media ${theme.media.lteMedium} {
      grid-template-columns: minmax(0, 1fr);
    }
  `}
`;

export const HeroTitle = styled.h1`
  font-size: clamp(3.2rem, 4vw, 4.8rem);
  font-weight: 800;
  line-height: 1.12;
  overflow-wrap: anywhere;
  word-break: break-word;

  em {
    font-style: normal;
    background: linear-gradient(transparent 62%, var(--pf-accent, #5cebae) 62%);
    padding: 0 0.4rem;
  }
`;

export const HeroText = styled.p`
  ${({ theme }) => css`
    margin-top: 1.8rem;
    max-width: var(--pf-text-width, 48rem);
    font-size: 1.65rem;
    line-height: 1.65;
    color: var(--pf-text, ${theme.colors.textMuted});
    overflow-wrap: anywhere;
    word-break: break-word;
  `}
`;

export const HeroActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: stretch;
  gap: 1.4rem;
  margin-top: 3rem;

  @media (max-width: 480px) {
    flex-direction: column;

    > * {
      width: 100%;
    }
  }
`;

const accentCss = css`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 5.2rem;
    padding: 0 2.6rem;
    border: 0.2rem solid transparent;
    border-radius: var(--pf-button-radius, ${theme.radii.pill});
    background: var(--pf-button, var(--pf-accent, ${theme.colors.mintStrong}));
    color: var(--pf-button-text, ${theme.colors.navy});
    font-family: var(--pf-heading, 'Montserrat', sans-serif);
    font-size: 1.55rem;
    font-weight: 700;
    text-decoration: none;
    cursor: pointer;

    &:focus-visible {
      outline: 0.2rem solid ${theme.colors.mintDark};
      outline-offset: 0.3rem;
    }
  `}
`;

export const AccentButton = styled.button`
  ${accentCss}
`;

export const AccentLink = styled.a`
  ${accentCss}
`;

const ghostCss = css`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 5.2rem;
    padding: 0 2.6rem;
    border: 0.2rem solid ${theme.colors.border};
    border-radius: var(--pf-button-radius, ${theme.radii.pill});
    background: transparent;
    color: var(--pf-heading-color, ${theme.colors.navy});
    font-family: var(--pf-heading, 'Montserrat', sans-serif);
    font-size: 1.55rem;
    font-weight: 600;
    text-decoration: none;
    cursor: pointer;

    &:hover {
      border-color: var(--pf-accent, ${theme.colors.mintStrong});
    }

    &:focus-visible {
      outline: 0.2rem solid ${theme.colors.mintDark};
      outline-offset: 0.3rem;
    }
  `}
`;

export const GhostButton = styled.button`
  ${ghostCss}
`;

export const GhostLink = styled.a`
  ${ghostCss}
`;

export const HeroArt = styled.div`
  ${({ theme }) => css`
    position: relative;
    /* a própria bolha verde recorta a foto: forma orgânica com
       overflow hidden, foto um pouco maior e descida, para a curva
       inferior cortar a base do torso naturalmente */
    aspect-ratio: 4 / 3;
    border-radius: 46% 54% 52% 48% / 44% 46% 54% 56%;
    overflow: hidden;

    &::before {
      content: '';
      position: absolute;
      inset: 0;
      background: var(--pf-accent, ${theme.colors.mint});
      opacity: 0.45;
    }

    &[data-shape='circle'] {
      aspect-ratio: 1;
      border-radius: 50%;
    }
    &[data-shape='rounded'] {
      border-radius: 2.4rem;
    }
    &[data-shape='arch'] {
      border-radius: 999px 999px 2.4rem 2.4rem;
    }
    &[data-shape='rectangle'] {
      border-radius: 0.8rem;
    }
    &[data-shape='none'] {
      border-radius: 0;
      overflow: visible;
    }
    &[data-shape='none']::before {
      display: none;
    }

    img {
      position: absolute;
      left: 50%;
      top: 13%;
      width: 104%;
      max-width: none;
      transform: translateX(-50%);
      /* foto recortada (fundo transparente) integrada à forma menta */
      filter: drop-shadow(0 1.6rem 2.4rem rgba(16, 21, 34, 0.18));
    }
  `}
`;
