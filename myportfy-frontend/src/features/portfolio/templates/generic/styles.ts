import styled, { css } from 'styled-components';
import { Link } from 'react-router-dom';

import {
  primaryButtonStyles,
  secondaryButtonStyles,
} from '../../../../shared/ui/styles/button-styles';

/* ---------- Shell do editor ---------- */

export const EditorShell = styled.div`
  ${({ theme }) => css`
    min-height: 100vh;
    background: #eef3f0;
    color: ${theme.colors.navy};
  `}
`;

export const Toolbar = styled.header`
  ${({ theme }) => css`
    position: sticky;
    top: 0;
    z-index: 60;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 1.2rem 2rem;
    min-height: 6.4rem;
    padding: 0.8rem 2rem;

    @media ${theme.media.lteMedium} {
      gap: 0.8rem;
      padding: 0.8rem 1.2rem;
    }
    background: ${theme.colors.surface};
    border-bottom: 0.1rem solid ${theme.colors.border};
  `}
`;

export const ToolbarBrand = styled(Link)`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    gap: 1rem;
    color: ${theme.colors.navy};
    text-decoration: none;

    img {
      height: 3.2rem;
      width: auto;
      display: block;
    }

    @media ${theme.media.lteMedium} {
      img {
        height: 2.8rem;
      }
    }
  `}
`;

export const ToolbarDivider = styled.span`
  ${({ theme }) => css`
    width: 0.1rem;
    height: 3.2rem;
    background: ${theme.colors.border};
  `}
`;

export const PortfolioName = styled.span`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    gap: 0.8rem;
    font-family: ${theme.font.family.heading};
    font-size: 1.5rem;
    font-weight: ${theme.font.weight.semibold};

    @media ${theme.media.lteMedium} {
      display: none;
    }
  `}
`;

export const SavedStatus = styled.span`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    font-size: 1.35rem;
    color: ${theme.colors.textMuted};

    &::before {
      content: '';
      width: 0.9rem;
      height: 0.9rem;
      border-radius: 50%;
      background: ${theme.colors.mintStrong};
    }
  `}
`;

export const ToolbarActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.8rem;
  margin-left: auto;
  @media (max-width: 768px) {
    .toolbar-label {
      display: none;
    }
  }

  @media (max-width: 768px) {
    margin-left: 0;
    width: 100%;
    flex-wrap: nowrap;

    > button {
      flex: 1;
      min-width: 0;
      padding: 0 0.6rem;
      font-size: 1.3rem;
      white-space: nowrap;
    }
  }
`;

export const ToolbarButton = styled.button<{ $primary?: boolean }>`
  ${({ $primary }) =>
    $primary ? primaryButtonStyles('medium') : secondaryButtonStyles('medium')}

  ${({ theme, $primary }) => css`
    &:disabled {
      background: ${$primary ? theme.colors.mintSoft : theme.colors.surface};
      color: ${theme.colors.mintDark};
    }
  `}
`;

export const EditorBody = styled.div<{ $preview?: boolean }>`
  ${({ theme, $preview }) => css`
    display: grid;
    grid-template-columns: ${$preview ? '1fr' : '34rem 1fr 28rem'};
    gap: 0;
    align-items: start;

    @media (max-width: 1100px) {
      grid-template-columns: ${$preview ? '1fr' : '30rem 1fr'};
    }

    @media ${theme.media.lteMedium} {
      grid-template-columns: 1fr;
    }
  `}
`;

export const SectionsPanel = styled.aside`
  ${({ theme }) => css`
    position: sticky;
    top: 6.4rem;
    height: calc(100vh - 6.4rem);
    padding: 2.4rem 1.6rem;
    background: ${theme.colors.surface};
    border-right: 0.1rem solid ${theme.colors.border};
    overflow-y: auto;

    h2 {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 0.8rem;
      font-size: 1.5rem;
      font-weight: ${theme.font.weight.bold};
    }

    @media ${theme.media.lteMedium} {
      position: static;
      height: auto;
      border-right: none;
      border-bottom: 0.1rem solid ${theme.colors.border};
    }
  `}
`;

export const PanelTabs = styled.div`
  ${({ theme }) => css`
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.4rem;
    padding: 0.4rem;
    border-radius: 1.4rem;
    background: ${theme.colors.mintSoft};

    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.6rem;
      min-height: 4.4rem;
      border: none;
      border-radius: 1.1rem;
      background: transparent;
      color: ${theme.colors.navy};
      font-family: ${theme.font.family.heading};
      font-size: 1.45rem;
      font-weight: ${theme.font.weight.bold};
      cursor: pointer;

      &[aria-selected='true'] {
        background: ${theme.colors.surface};
        box-shadow: 0 0.2rem 0.8rem rgba(16, 21, 34, 0.12);
      }

      &:focus-visible {
        outline: 0.3rem solid ${theme.colors.focusRing};
        outline-offset: 0.2rem;
      }
    }
  `}
`;

export const SectionList = styled.ul`
  ${({ theme }) => css`
    display: grid;
    gap: 0.4rem;
    margin-top: 1.6rem;
    list-style: none;

    @media ${theme.media.lteMedium} {
      grid-template-columns: 1fr;
    }
  `}
`;

export const SectionItem = styled.li<{
  $active?: boolean;
  $hidden?: boolean;
  $dropTarget?: boolean;
}>`
  ${({ theme, $active, $hidden, $dropTarget }) => css`
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.4rem 0.6rem 0.4rem 1.2rem;
    border-radius: 1.2rem;
    background: ${$active ? theme.colors.mintSoft : 'transparent'};
    border-left: 0.4rem solid
      ${$active ? theme.colors.mintStrong : 'transparent'};
    opacity: ${$hidden ? 0.55 : 1};
    box-shadow: ${
      $dropTarget ? `inset 0 0.3rem 0 ${theme.colors.mintDark}` : 'none'
    };

    .section-grip {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2.4rem;
      min-height: 4.4rem;
      margin-left: -0.8rem;
      color: ${theme.colors.textMuted};
      cursor: grab;
      touch-action: none;

      &:active {
        cursor: grabbing;
      }
    }

    button {
      border: none;
      background: transparent;
      cursor: pointer;
      color: ${theme.colors.navy};
    }

    .section-actions button,
    .eye {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 3.6rem;
      height: 3.6rem;
      padding: 0;
      border-radius: 0.8rem;
      font-size: 1.4rem;

      &:hover:not(:disabled) {
        background: ${theme.colors.mintSoft};
        color: ${theme.colors.mintDark};
      }

      &:disabled {
        opacity: 0.35;
        cursor: default;
      }
    }

    .section-name {
      flex: 1;
      min-width: 0;
      min-height: 4.4rem;
      padding: 0.8rem 0;
      text-align: left;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: 1.45rem;
      font-weight: ${$active ? theme.font.weight.bold : theme.font.weight.medium};
      font-family: ${theme.font.family.body};
    }

    .eye {
      color: ${theme.colors.textMuted};
    }
  `}
`;

export const AddSectionButton = styled.button`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.8rem;
    width: 100%;
    margin-top: 2rem;
    min-height: 4.4rem;
    padding: 0 1.2rem;
    border: 0.2rem dashed ${theme.colors.border};
    border-radius: 1.2rem;
    background: transparent;
    color: ${theme.colors.mintDark};
    font-family: ${theme.font.family.heading};
    font-size: 1.45rem;
    font-weight: ${theme.font.weight.bold};
    cursor: pointer;

    &:hover {
      border-color: ${theme.colors.mintStrong};
      background: ${theme.colors.mintSoft};
    }
  `}
`;

export const CanvasWrap = styled.div`
  ${({ theme }) => css`
    padding: 2.4rem;
    min-width: 0;

    @media ${theme.media.lteMedium} {
      padding: 1.6rem;
    }
  `}
`;

export const Canvas = styled.div<{ $public?: boolean }>`
  ${({ theme, $public }) => css`
    max-width: 108rem;
    margin: 0 auto;
    overflow: hidden;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 2rem;
    background: ${theme.colors.surface};
    box-shadow: ${theme.shadows.cardHover};

    ${
      $public &&
      css`
        /* Landing page: ocupa a tela inteira, sem card/margens. */
        max-width: none;
        margin: 0;
        border: none;
        border-radius: 0;
        box-shadow: none;
        min-height: 100svh;
      `
    }
  `}
`;

export const CustomizePanel = styled.aside`
  ${({ theme }) => css`
    position: sticky;
    top: 6.4rem;
    height: calc(100vh - 6.4rem);
    padding: 2.4rem;
    background: ${theme.colors.surface};
    border-left: 0.1rem solid ${theme.colors.border};
    overflow-y: auto;

    h2 {
      font-size: 1.6rem;
      font-weight: ${theme.font.weight.bold};
    }

    h3 {
      margin-top: 2.8rem;
      font-size: 1.35rem;
      font-weight: ${theme.font.weight.bold};
      color: ${theme.colors.textMuted};
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }

    @media (max-width: 1100px) {
      display: none;
    }

    @media ${theme.media.lteMedium} {
      display: block;
      position: static;
      height: auto;
      border-left: none;
      border-top: 0.1rem solid ${theme.colors.border};
    }
  `}
`;

export const Swatches = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  margin-top: 1.4rem;
`;

export const Swatch = styled.button<{ $color: string; $active?: boolean }>`
  ${({ theme, $color, $active }) => css`
    width: 3.8rem;
    height: 3.8rem;
    border-radius: 50%;
    border: 0.3rem solid
      ${$active ? theme.colors.mintDark : theme.colors.border};
    background: ${$color};
    color: ${theme.colors.white};
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 1.5rem;
    transition: ${theme.transitions.fast};

    &:hover {
      transform: scale(1.08);
    }
  `}
`;

export const FieldRow = styled.label`
  ${({ theme }) => css`
    display: grid;
    gap: 0.6rem;
    margin-top: 1.4rem;
    font-size: 1.4rem;
    font-weight: ${theme.font.weight.semibold};
    color: ${theme.colors.navy};

    select {
      padding: 1.1rem 1.2rem;
      border: 0.2rem solid ${theme.colors.border};
      border-radius: 1.2rem;
      background: ${theme.colors.surface};
      font-size: 1.45rem;
      color: ${theme.colors.navy};
      cursor: pointer;

      &:focus,
      &:focus-visible {
        outline: none;
        border-color: ${theme.colors.mintDark};
        box-shadow: ${theme.shadows.focus};
      }
    }
  `}
`;

export const PanelActions = styled.div`
  display: flex;
  gap: 1rem;
  margin-top: 3.2rem;
`;

export const PanelButton = styled.button<{ $primary?: boolean }>`
  ${({ $primary }) =>
    $primary ? primaryButtonStyles('medium') : secondaryButtonStyles('medium')}
  flex: 1;
  border-radius: 1.2rem;
`;

export const PanelNote = styled.p`
  ${({ theme }) => css`
    margin-top: 1.6rem;
    font-size: 1.3rem;
    line-height: 1.5;
    color: ${theme.colors.textMuted};
  `}
`;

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

export const SectionHeading = styled.h2`
  font-size: 2.8rem;
  font-weight: 800;
  overflow-wrap: anywhere;
  word-break: break-word;
`;

export const SectionLead = styled.p`
  ${({ theme }) => css`
    margin-top: 1.2rem;
    max-width: var(--pf-text-width, 62rem);
    font-size: 1.6rem;
    line-height: 1.65;
    color: var(--pf-text, ${theme.colors.textMuted});
    overflow-wrap: anywhere;
    word-break: break-word;
  `}
`;

export const ProjectsGrid = styled.div`
  ${({ theme }) => css`
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--pf-item-gap, 2rem);
    margin-top: 3rem;

    @media ${theme.media.lteMedium} {
      grid-template-columns: minmax(0, 1fr);
    }
  `}
`;

const projectCardCss = css`
  ${({ theme }) => css`
    display: block;
    min-width: 0;
    overflow: hidden;
    border: 0.1rem solid var(--pf-item-border, ${theme.colors.border});
    border-radius: var(--pf-radius, 1.8rem);
    background: var(--pf-item-bg, var(--pf-bg, ${theme.colors.surface}));
    color: var(--pf-item-text, var(--pf-heading-color, ${theme.colors.navy}));
    position: relative;
    text-decoration: none;

    img {
      width: 100%;
      height: 15rem;
      object-fit: contain;
      padding: 1.6rem;
      background: color-mix(
        in srgb,
        var(--pf-accent, #5cebae) 18%,
        transparent
      );
    }

    div {
      padding: 1.8rem;
    }

    h3 {
      font-size: 1.7rem;
      overflow-wrap: anywhere;
      word-break: break-word;
    }

    p {
      margin-top: 0.6rem;
      font-size: 1.4rem;
      line-height: 1.55;
      color: var(--pf-text, ${theme.colors.textMuted});
      overflow-wrap: anywhere;
      word-break: break-word;
    }
  `}
`;

export const ProjectCard = styled.article`
  ${projectCardCss}
`;

/** Card clicável (só quando o projeto tem link http/https válido). */
export const ProjectCardLink = styled.a`
  ${projectCardCss}

  ${({ theme }) => css`
    cursor: pointer;
    transition: ${theme.transitions.fast};

    &:hover {
      border-color: var(--pf-accent, ${theme.colors.mintStrong});
      box-shadow: ${theme.shadows.cardHover};
    }

    &:focus-visible {
      outline: 0.25rem solid ${theme.colors.mintDark};
      outline-offset: 0.3rem;
    }
  `}
`;

export const ProjectCardCta = styled.span`
  ${({ theme }) => css`
    display: inline-block;
    margin-top: 1.2rem;
    color: var(--pf-heading-color, ${theme.colors.mintDark});
    font-family: var(--pf-heading, 'Montserrat', sans-serif);
    font-size: 1.4rem;
    font-weight: 700;
  `}
`;

export const SkillsList = styled.ul`
  ${({ theme }) => css`
    display: flex;
    flex-wrap: wrap;
    gap: var(--pf-item-gap, 1rem);
    margin-top: 2.4rem;
    list-style: none;

    li {
      display: inline-flex;
      align-items: center;
      gap: 0.6rem;
      min-height: 3.6rem;
      padding: var(--pf-item-pad, 0 1.6rem);
      border: 0.1rem solid var(--pf-item-border, transparent);
      border-radius: var(--pf-button-radius, ${theme.radii.pill});
      background: var(
        --pf-item-bg,
        color-mix(in srgb, var(--pf-accent, #5cebae) 22%, transparent)
      );
      color: var(
        --pf-item-text,
        var(--pf-heading-color, ${theme.colors.mintDark})
      );
      font-size: var(--pf-item-font, 1.4rem);
      font-weight: ${theme.font.weight.semibold};
    }
  `}
`;

export const Timeline = styled.ul`
  ${({ theme }) => css`
    display: grid;
    gap: var(--pf-item-gap, 2rem);
    margin-top: 2.8rem;
    list-style: none;

    li {
      padding-left: 2.4rem;
      border-left: 0.3rem solid
        var(--pf-item-border, var(--pf-accent, ${theme.colors.mintStrong}));
      background: var(--pf-item-bg, transparent);
      color: var(--pf-item-text, inherit);
      font-size: var(--pf-item-font, 1.4rem);
    }

    strong {
      font-family: var(--pf-heading, 'Montserrat', sans-serif);
      font-size: 1.65rem;
    }

    span {
      display: block;
      margin-top: 0.2rem;
      font-size: 1.35rem;
      color: var(--pf-heading-color, ${theme.colors.mintDark});
      font-weight: ${theme.font.weight.semibold};
    }

    p {
      margin-top: 0.6rem;
      font-size: 1.5rem;
      line-height: 1.6;
      color: var(--pf-text, ${theme.colors.textMuted});
    }
  `}
`;

export const ContactBox = styled.div`
  ${({ theme }) => css`
    padding: 3.6rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: var(--pf-radius, 2.4rem);
    background: color-mix(
      in srgb,
      var(--pf-accent, #5cebae) 16%,
      var(--pf-bg, #fcfcfc)
    );
    color: var(--pf-text, ${theme.colors.textMuted});
    text-align: center;

    h2 {
      color: var(--pf-heading-color, ${theme.colors.navy});
      font-size: 2.8rem;
      overflow-wrap: break-word;
    }

    @media ${theme.media.lteMedium} {
      padding: 2.4rem 1.6rem;

      h2 {
        font-size: 2.3rem;
      }
    }

    p {
      margin: 1.2rem auto 2.4rem;
      max-width: 48rem;
      font-size: 1.55rem;
      line-height: 1.6;
      color: var(--pf-text, ${theme.colors.textMuted});
    }
  `}
`;

export const CustomSectionInput = styled.input`
  ${({ theme }) => css`
    width: 100%;
    border: none;
    border-bottom: 0.2rem dashed ${theme.colors.border};
    background: transparent;
    font-family: var(--pf-heading, 'Montserrat', sans-serif);
    font-size: 2.8rem;
    font-weight: 800;
    color: var(--pf-heading-color, ${theme.colors.navy});

    &:focus,
    &:focus-visible {
      outline: none;
      border-color: var(--pf-accent, ${theme.colors.mintStrong});
    }
  `}
`;

export const CustomSectionText = styled.textarea`
  ${({ theme }) => css`
    width: 100%;
    margin-top: 1.6rem;
    padding: 1.4rem;
    border: 0.2rem dashed ${theme.colors.border};
    border-radius: 1.4rem;
    background: transparent;
    font-size: 1.6rem;
    line-height: 1.6;
    color: var(--pf-text, ${theme.colors.textMuted});
    text-align: inherit;
    resize: vertical;

    &:focus,
    &:focus-visible {
      outline: none;
      border-color: var(--pf-accent, ${theme.colors.mintStrong});
    }
  `}
`;

export const PublicWrap = styled.main`
  width: 100%;
  min-height: 100svh;
  margin: 0;
  padding: 0;
`;

/** Atalho flutuante para o dono editar o próprio portfólio público. */
export const EditPortfolioButton = styled(Link)`
  ${({ theme }) => css`
    position: fixed;
    right: 2.4rem;
    bottom: 2.4rem;
    z-index: 70;
    display: inline-flex;
    align-items: center;
    gap: 0.8rem;
    padding: 1.2rem 2rem;
    border-radius: 999px;
    background: ${theme.colors.mintStrong};
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.heading};
    font-size: 1.5rem;
    font-weight: ${theme.font.weight.semibold};
    text-decoration: none;
    box-shadow: 0 0.8rem 2.4rem rgba(16, 21, 34, 0.28);

    &:hover,
    &:focus-visible {
      background: ${theme.colors.mint};
      color: ${theme.colors.navy};
    }

    @media ${theme.media.lteMedium} {
      right: 1.6rem;
      bottom: 1.6rem;
      padding: 1rem 1.6rem;
      font-size: 1.4rem;
    }
  `}
`;

export const StateMessage = styled.main`
  ${({ theme }) => css`
    max-width: 72rem;
    margin: 0 auto;
    padding: 8rem 2.4rem;
    text-align: center;

    h1 {
      font-family: ${theme.font.family.heading};
      font-size: 3.2rem;
      color: var(--pf-heading-color, ${theme.colors.navy});
      margin-bottom: 1.6rem;
    }

    p {
      font-size: 1.6rem;
      line-height: 1.6;
      color: var(--pf-text, ${theme.colors.textMuted});
      margin-bottom: 2.4rem;
    }

    a,
    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 4.4rem;
      padding: 0 2.4rem;
      border: none;
      border-radius: ${theme.radii.pill};
      background: ${theme.colors.mintStrong};
      color: var(--pf-heading-color, ${theme.colors.navy});
      font-family: ${theme.font.family.heading};
      font-size: 1.5rem;
      font-weight: ${theme.font.weight.bold};
      text-decoration: none;
      cursor: pointer;
    }
  `}
`;

export const EditorField = styled.label`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    margin-bottom: 1.4rem;
    font-size: 1.35rem;
    font-weight: 700;
    color: var(--pf-heading-color, ${theme.colors.navy});

    input,
    textarea {
      min-height: 4.4rem;
      padding: 1rem 1.2rem;
      border: 0.15rem solid ${theme.colors.border};
      border-radius: 1rem;
      background: ${theme.colors.surface};
      font-family: inherit;
      font-size: 1.45rem;
      font-weight: 400;
      color: var(--pf-heading-color, ${theme.colors.navy});
      resize: vertical;

      &[aria-invalid='true'] {
        border-color: ${theme.colors.crimson};
      }

      &:focus,
      &:focus-visible {
        outline: none;
        border-color: var(--pf-accent, ${theme.colors.mintStrong});
        box-shadow: 0 0 0 0.3rem ${theme.colors.mintSoft};
      }
    }
  `}
`;

export const FieldError = styled.span`
  ${({ theme }) => css`
    display: block;
    font-size: 1.3rem;
    font-weight: 600;
    line-height: 1.45;
    color: ${theme.colors.crimsonDark};
    overflow-wrap: anywhere;
  `}
`;

export const FieldHint = styled.span`
  ${({ theme }) => css`
    font-size: 1.25rem;
    font-weight: 400;
    color: var(--pf-text, ${theme.colors.textMuted});
    text-align: right;
  `}
`;

export const SectionActions = styled.span`
  display: inline-flex;
  gap: 0.2rem;

  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 3.6rem;
    height: 3.6rem;
    border: none;
    background: none;
    padding: 0;
    border-radius: 0.8rem;
    font-size: 1.3rem;
    color: inherit;
    cursor: pointer;
    opacity: 0.75;

    &:hover:not(:disabled) {
      opacity: 1;
    }

    &:disabled {
      opacity: 0.3;
      cursor: default;
    }
  }
`;

export const ItemEdit = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    gap: 0.8rem;
    margin-top: 1.2rem;

    input,
    textarea {
      width: 100%;
      padding: 0.9rem 1.1rem;
      border: 0.15rem dashed ${theme.colors.border};
      border-radius: 1rem;
      background: transparent;
      font-family: inherit;
      font-size: 1.45rem;
      color: var(--pf-heading-color, ${theme.colors.navy});
      resize: vertical;

      &[aria-invalid='true'] {
        border-color: ${theme.colors.crimson};
      }

      &:focus,
      &:focus-visible {
        outline: none;
        border-color: var(--pf-accent, ${theme.colors.mintStrong});
      }
    }
  `}
`;

export const SmallButton = styled.button`
  ${({ theme }) => css`
    align-self: flex-start;
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    min-height: 3.6rem;
    padding: 0 1.6rem;
    border: 0.15rem solid ${theme.colors.border};
    border-radius: ${theme.radii.pill};
    background: ${theme.colors.surface};
    color: var(--pf-heading-color, ${theme.colors.navy});
    font-size: 1.35rem;
    font-weight: 700;
    cursor: pointer;

    &:hover {
      background: ${theme.colors.mintSoft};
    }
  `}
`;

export const PaletteGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.8rem;
  margin-top: 1.4rem;
`;

export const PaletteButton = styled.button`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: 0.8rem;
    min-height: 4rem;
    padding: 0.6rem 1rem;
    border: 0.15rem solid ${theme.colors.border};
    border-radius: 1.2rem;
    background: ${theme.colors.surface};
    color: ${theme.colors.navy};
    font-size: 1.3rem;
    font-weight: 600;
    text-align: left;
    cursor: pointer;

    &:hover {
      border-color: ${theme.colors.mintDark};
    }

    .dots {
      display: inline-flex;
      flex-shrink: 0;
    }

    .dot {
      width: 1.6rem;
      height: 1.6rem;
      border-radius: 50%;
      border: 0.1rem solid ${theme.colors.border};
      margin-left: -0.5rem;
    }

    .dot:first-child {
      margin-left: 0;
    }
  `}
`;

export const ColorField = styled.label`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: 1rem;
    margin-top: 1.2rem;
    font-size: 1.4rem;
    font-weight: ${theme.font.weight.semibold};
    color: ${theme.colors.navy};

    input[type='color'] {
      width: 4.4rem;
      height: 3.6rem;
      padding: 0.2rem;
      border: 0.15rem solid ${theme.colors.border};
      border-radius: 1rem;
      background: ${theme.colors.surface};
      cursor: pointer;
      flex-shrink: 0;
    }

    input[type='text'] {
      width: 9.5rem;
      margin-left: auto;
      padding: 0.8rem;
      border: 0.15rem solid ${theme.colors.border};
      border-radius: 0.8rem;
      font-size: 1.3rem;
      text-transform: uppercase;
      color: ${theme.colors.navy};
    }
  `}
`;

export const ToggleField = styled.label`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: 1rem;
    margin-top: 1.4rem;
    font-size: 1.4rem;
    font-weight: ${theme.font.weight.semibold};
    color: ${theme.colors.navy};
    cursor: pointer;

    input {
      width: 1.8rem;
      height: 1.8rem;
      accent-color: ${theme.colors.mintDark};
    }
  `}
`;

export const ItemCards = styled.ul`
  ${({ theme }) => css`
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--pf-item-gap, 1rem);
    margin-top: 2.4rem;
    list-style: none;

    li {
      position: relative;
      padding: 1.6rem;
      border: 0.1rem solid var(--pf-item-border, ${theme.colors.border});
      border-radius: var(--pf-radius, 1.8rem);
      background: var(--pf-item-bg, var(--pf-bg, ${theme.colors.surface}));
      color: var(--pf-item-text, var(--pf-heading-color, ${theme.colors.navy}));
      font-size: var(--pf-item-font, 1.4rem);
    }

    strong {
      font-family: var(--pf-heading, 'Montserrat', sans-serif);
      font-size: 1.1em;
    }

    span {
      display: block;
      margin-top: 0.2rem;
      font-weight: ${theme.font.weight.semibold};
      opacity: 0.8;
    }

    p {
      margin-top: 0.6rem;
      line-height: 1.55;
      opacity: 0.85;
    }

    @media ${theme.media.lteMedium} {
      grid-template-columns: minmax(0, 1fr);
    }
  `}
`;

export const ItemActions = styled.span`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    margin-left: 0.6rem;
    vertical-align: middle;

    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2.6rem;
      height: 2.6rem;
      padding: 0;
      border: none;
      border-radius: 50%;
      background: transparent;
      color: inherit;
      font-size: 1.15rem;
      cursor: pointer;
      opacity: 0.65;

      &:hover,
      &:focus-visible {
        opacity: 1;
        background: color-mix(
          in srgb,
          var(--pf-accent, #5cebae) 35%,
          transparent
        );
        outline: none;
      }
    }

    article > &,
    li > & {
      float: right;
    }
  `}
`;

export const AlignmentBar = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.6rem;
    margin-top: 1.4rem;
    padding: 0.8rem;
    border: 0.1rem dashed ${theme.colors.border};
    border-radius: 1.2rem;
    background: color-mix(in srgb, ${theme.colors.mintSoft} 45%, transparent);
    color: ${theme.colors.navy};
    font-size: 1.25rem;
    font-weight: 700;
    text-align: left;

    > span {
      padding-inline: 0.4rem;
    }

    .pf-width-row {
      display: inline-flex;
      align-items: center;
      gap: 0.6rem;
      min-height: 4.4rem;
      padding-inline: 0.4rem;
    }

    input[type='range'] {
      width: 12rem;
      accent-color: ${theme.colors.mintDark};
    }

    output {
      min-width: 5.2rem;
      font-variant-numeric: tabular-nums;
    }

    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      min-height: 4.4rem;
      padding: 0 1rem;
      border: 0.1rem solid ${theme.colors.border};
      border-radius: ${theme.radii.pill};
      background: ${theme.colors.surface};
      color: ${theme.colors.navy};
      font: inherit;
      cursor: pointer;

      &[aria-pressed='true'] {
        border-color: ${theme.colors.mintDark};
        background: ${theme.colors.mint};
        color: ${theme.colors.navy};
      }

      &:focus-visible {
        outline: 0.25rem solid ${theme.colors.mintDark};
        outline-offset: 0.2rem;
      }

      @media ${theme.media.lteMedium} {
        flex: 1 1 auto;
        padding-inline: 0.7rem;

        span {
          display: none;
        }
      }
    }
  `}
`;

export const ItemStyleBar = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: 1rem 1.4rem;
    margin-top: 1.6rem;
    padding: 1.2rem;
    border: 0.1rem dashed ${theme.colors.border};
    border-radius: 1.2rem;
    font-size: 1.25rem;
    font-weight: 600;
    color: ${theme.colors.navy};

    label {
      display: grid;
      gap: 0.4rem;
    }

    select {
      min-height: 3.4rem;
      padding: 0 0.8rem;
      border: 0.1rem solid ${theme.colors.border};
      border-radius: 0.8rem;
      background: ${theme.colors.surface};
      font: inherit;
    }

    input[type='color'] {
      width: 4.4rem;
      height: 3.4rem;
      padding: 0.2rem;
      border: 0.1rem solid ${theme.colors.border};
      border-radius: 0.8rem;
      background: ${theme.colors.surface};
      cursor: pointer;
    }

    > button {
      min-height: 3.4rem;
      padding: 0 1.2rem;
      border: 0.1rem solid ${theme.colors.border};
      border-radius: ${theme.radii.pill};
      background: ${theme.colors.surface};
      font: inherit;
      cursor: pointer;
    }
  `}
`;

/* Foto do portfólio: preview arrastável + controles de ajuste (#80). */
export const PhotoPreview = styled.div`
  ${({ theme }) => css`
    position: relative;
    aspect-ratio: 4 / 3;
    margin-bottom: 1.2rem;
    border-radius: 46% 54% 52% 48% / 44% 46% 54% 56%;
    overflow: hidden;
    background: ${theme.colors.mintSoft};
    cursor: grab;
    touch-action: none;
    user-select: none;

    &:active {
      cursor: grabbing;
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
    }

    img {
      position: absolute;
      max-width: none;
      pointer-events: none;
      filter: drop-shadow(0 1.2rem 1.8rem rgba(16, 21, 34, 0.18));
    }
  `}
`;

export const PhotoActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.8rem;
  margin-bottom: 1.4rem;
`;

export const PhotoSlider = styled.label`
  ${({ theme }) => css`
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: 0.4rem 1rem;
    margin-top: 1rem;
    font-size: 1.35rem;
    font-weight: 700;
    color: ${theme.colors.navy};

    span {
      font-weight: 400;
      color: ${theme.colors.textMuted};
      font-variant-numeric: tabular-nums;
    }

    input[type='range'] {
      grid-column: 1 / -1;
      width: 100%;
      min-height: 3.2rem;
      accent-color: ${theme.colors.mintDark};
      cursor: pointer;
    }
  `}
`;

export const HiddenFileInput = styled.input`
  display: none;
`;

/** Card de publicação destacada: clicável, sem movimento no hover. */
export const FeaturedPostCard = styled(Link)`
  ${projectCardCss}

  ${({ theme }) => css`
    cursor: pointer;

    &:hover {
      border-color: var(--pf-accent, ${theme.colors.mintStrong});
      box-shadow: ${theme.shadows.cardHover};
    }

    &:focus-visible {
      outline: 0.25rem solid ${theme.colors.mintDark};
      outline-offset: 0.3rem;
    }
  `}
`;

export const PostCardMeta = styled.span`
  ${({ theme }) => css`
    display: inline-flex;
    gap: 1.6rem;
    margin-top: 1.2rem;
    font-size: 1.35rem;
    font-weight: 700;
    color: var(--pf-heading-color, ${theme.colors.mintDark});

    span {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
    }
  `}
`;

/** Links sociais da seção de contatos (ícone ou ícone + texto). */
export const SocialList = styled.ul`
  ${({ theme }) => css`
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 1rem;
    margin: 0 auto 2.4rem;
    padding: 0;
    list-style: none;

    li {
      display: inline-flex;
      align-items: center;
    }

    a {
      display: inline-flex;
      align-items: center;
      gap: 0.7rem;
      min-height: 4.4rem;
      padding: 0 1.2rem;
      border: 0.12rem solid
        color-mix(in srgb, var(--pf-accent, #5cebae) 55%, transparent);
      border-radius: var(--pf-button-radius, ${theme.radii.pill});
      background: var(--pf-bg, ${theme.colors.surface});
      color: var(--pf-heading-color, ${theme.colors.navy});
      font-size: 1.9rem;
      font-weight: 600;
      text-decoration: none;

      span {
        font-size: 1.4rem;
      }

      &:hover,
      &:focus-visible {
        border-color: var(--pf-accent, ${theme.colors.mintStrong});
        color: var(--pf-accent, ${theme.colors.mintDark});
        outline: none;
      }
    }

    @media ${theme.media.lteMedium} {
      gap: 0.8rem;
    }
  `}
`;

export const PostPicker = styled.div`
  ${({ theme }) => css`
    margin-top: 2rem;
    padding: 1.6rem;
    border: 0.1rem dashed ${theme.colors.border};
    border-radius: 1.4rem;
    background: ${theme.colors.surface};

    > input {
      width: 100%;
      min-height: 4rem;
      padding: 0 1.2rem;
      border: 0.1rem solid ${theme.colors.border};
      border-radius: 1rem;
      font: inherit;
    }

    ul {
      margin-top: 1.2rem;
      list-style: none;
      display: grid;
      gap: 0.6rem;
      max-height: 28rem;
      overflow-y: auto;
    }

    li button {
      width: 100%;
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 0.9rem 1.2rem;
      border: 0.1rem solid ${theme.colors.border};
      border-radius: 1rem;
      background: transparent;
      color: ${theme.colors.navy};
      font: inherit;
      text-align: left;
      cursor: pointer;

      &[aria-pressed='true'] {
        border-color: ${theme.colors.mintDark};
        background: color-mix(
          in srgb,
          var(--pf-accent, #5cebae) 20%,
          transparent
        );
        font-weight: 700;
      }

      &:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
    }

    p {
      margin-top: 1rem;
      font-size: 1.35rem;
      color: ${theme.colors.textMuted};
    }
  `}
`;

/** Seletor de ícone buscável do editor de link social. */
export const IconPicker = styled.div`
  ${({ theme }) => css`
    display: grid;
    gap: 0.8rem;
    text-align: left;

    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr));
      gap: 0.6rem;
      max-height: 22rem;
      overflow-y: auto;
      padding: 0.2rem;
    }

    button {
      display: inline-flex;
      align-items: center;
      gap: 0.6rem;
      min-height: 3.8rem;
      padding: 0 0.9rem;
      border: 0.12rem solid ${theme.colors.border};
      border-radius: 1rem;
      background: ${theme.colors.surface};
      color: ${theme.colors.navy};
      font-size: 1.25rem;
      font-weight: 600;
      cursor: pointer;

      svg {
        font-size: 1.7rem;
        flex-shrink: 0;
      }

      &[aria-pressed='true'] {
        border-color: var(--pf-accent, ${theme.colors.mintStrong});
        background: color-mix(
          in srgb,
          var(--pf-accent, #5cebae) 22%,
          var(--pf-bg, #fcfcfc)
        );
      }

      &:hover,
      &:focus-visible {
        border-color: var(--pf-accent, ${theme.colors.mintStrong});
        outline: none;
      }
    }
  `}
`;

/** Foto do card clicável no editor: trocar/remover sem sair do card. */
export const CardImageButton = styled.button`
  ${({ theme }) => css`
    position: relative;
    display: block;
    width: 100%;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
    font: inherit;

    img {
      display: block;
    }
    span {
      position: absolute;
      right: 1rem;
      bottom: 1rem;
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      min-height: 3.4rem;
      padding: 0 1.2rem;
      border-radius: ${theme.radii.pill};
      background: rgba(16, 21, 34, 0.85);
      color: #a0f3d0;
      font-size: 1.3rem;
      font-weight: 700;
    }
    &:focus-visible {
      outline: 0.25rem solid ${theme.colors.mintDark};
      outline-offset: -0.25rem;
    }
    &:disabled {
      cursor: wait;
      opacity: 0.75;
    }
  `}
`;

export const PhotoShapeRow = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-wrap: wrap;
    gap: 0.8rem;
    margin-top: 1rem;

    button {
      min-height: 3.8rem;
      padding: 0 1.3rem;
      border: 0.1rem solid ${theme.colors.border};
      border-radius: ${theme.radii.pill};
      background: ${theme.colors.surface};
      color: ${theme.colors.navy};
      font: inherit;
      font-size: 1.35rem;
      font-weight: 700;
      cursor: pointer;
    }
    button[aria-pressed='true'] {
      background: ${theme.colors.mint};
      border-color: ${theme.colors.mintDark};
    }
    button:focus-visible {
      outline: 0.25rem solid ${theme.colors.mintDark};
      outline-offset: 0.2rem;
    }
  `}
`;

export const BlockList = styled.div`
  display: grid;
  gap: 1.6rem;
  margin-top: 1.6rem;
  min-width: 0;
`;
export const BlockText = styled.div`
  ${({ theme }) => css`
    min-width: 0;
    h3 {
      font-size: 2rem;
      margin-bottom: 0.6rem;
    }
    ul {
      padding-left: 2rem;
      display: grid;
      gap: 0.4rem;
      font-size: 1.55rem;
      line-height: 1.55;
    }
    p {
      font-size: 1.55rem;
      line-height: 1.6;
      color: var(--pf-text, ${theme.colors.textMuted});
    }
  `}
`;
export const BlockDivider = styled.div`
  hr {
    border: none;
    border-top: 0.2rem solid var(--pf-accent, #5cebae);
    border-radius: 999px;
  }
`;
export const BlockCta = styled.div`
  ${({ theme }) => css`
    a,
    span {
      display: inline-flex;
      align-items: center;
      min-height: 4.8rem;
      padding: 0 2.4rem;
      border-radius: 999px;
      background: var(--pf-accent, ${theme.colors.mint});
      color: ${theme.colors.navy};
      font-weight: 700;
      font-size: 1.55rem;
      text-decoration: none;
    }
  `}
`;
export const BlockImage = styled.figure`
  ${({ theme }) => css`
    margin: 0;
    display: grid;
    gap: 0.6rem;
    img {
      width: 100%;
      max-height: 48rem;
      object-fit: cover;
      border-radius: 1.6rem;
    }
    figcaption {
      font-size: 1.35rem;
      color: ${theme.colors.textMuted};
    }
    button {
      min-height: 12rem;
      border: 0.2rem dashed ${theme.colors.mintStrong};
      border-radius: 1.6rem;
      background: ${theme.colors.mintSoft};
      color: ${theme.colors.navy};
      font: inherit;
      cursor: pointer;
    }
  `}
`;
export const BlockCard = styled.div`
  ${({ theme }) => css`
    display: grid;
    gap: 1rem;
    overflow: hidden;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 1.6rem;
    background: ${theme.colors.surface};
    padding: 1.6rem;
    img {
      width: 100%;
      max-height: 32rem;
      object-fit: cover;
      border-radius: 1.2rem;
    }
    h3 {
      font-size: 1.9rem;
      margin-bottom: 0.4rem;
    }
    a {
      color: ${theme.colors.mintDark};
      font-weight: 700;
    }
  `}
`;
