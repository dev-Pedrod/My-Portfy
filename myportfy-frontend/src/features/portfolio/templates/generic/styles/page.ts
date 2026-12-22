import styled, { css } from 'styled-components';
import { Link } from 'react-router-dom';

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
