import { css } from 'styled-components';

/** Superfície de card de projeto/publicação em destaque. */
export const projectCardCss = css`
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
