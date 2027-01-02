import styled, { css } from 'styled-components';
import { Link } from 'react-router-dom';

import {
  darkTheme,
  theme as lightTheme,
} from '../../../../../shared/ui/styles/theme';

export const PublicWrap = styled.main`
  width: 100%;
  min-height: 100svh;
  margin: 0;
  padding: 0;
`;

/** Atalho flutuante para o dono editar o próprio portfólio público. */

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
    box-shadow: ${theme.shadows.portfolioCard};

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

/* ---------- Assinatura "Feito com MyPortfy" (só a página pública) ---------- */

/*
 * Selo "Feito com MyPortfy": faixa da plataforma, com as paletas do
 * produto (nunca as cores do template do usuário), para assinar
 * qualquer portfólio do mesmo jeito. Quem decide o tom é o template
 * (prop `$dark`, pela luminância do fundo): as duas variantes leem
 * os objetos de tema do produto (claro e `darkTheme`), nunca o tema
 * vigente do app — o selo é conteúdo do portfólio e a regra da #936
 * vale para ele também (#916).
 */
export const MadeWithBar = styled.div<{ $dark?: boolean }>`
  ${({ $dark }) => css`
    background: ${$dark ? darkTheme.colors.surface : lightTheme.colors.surface};
    border-top: 0.1rem solid
      ${$dark ? darkTheme.colors.border : lightTheme.colors.border};
  `}
`;

export const MadeWithLink = styled(Link)<{ $dark?: boolean }>`
  ${({ $dark }) => css`
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.6rem;
    width: 100%;
    min-height: 4.4rem;
    padding: 1.2rem 2.4rem;
    color: ${$dark ? darkTheme.colors.textMuted : lightTheme.colors.textMuted};
    font-size: ${lightTheme.font.sizes.xsmall};
    text-decoration: none;

    &:hover,
    &:focus-visible {
      color: ${$dark ? darkTheme.colors.text : lightTheme.colors.text};
      text-decoration: underline;
      text-decoration-color: ${
        $dark ? darkTheme.colors.mintDark : lightTheme.colors.mintDark
      };
      text-underline-offset: 0.35rem;
    }
  `}
`;

export const MadeWithMark = styled.span`
  display: inline-flex;
  align-items: center;

  img {
    height: 1.8rem;
    width: auto;
    display: block;
  }
`;
