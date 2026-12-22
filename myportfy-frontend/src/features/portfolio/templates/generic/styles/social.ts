import styled, { css } from 'styled-components';

import { projectCardCss } from './shared';
import { Link } from 'react-router-dom';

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
