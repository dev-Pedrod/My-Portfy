import { css } from 'styled-components';

/** Superfície de card de projeto/publicação em destaque. */
export const projectCardCss = css`
  display: block;
  min-width: 0;
  overflow: hidden;
  border: 0.1rem solid var(--pf-item-border, #d8e2dc);
  border-radius: var(--pf-radius, 1.8rem);
  background: var(--pf-item-bg, var(--pf-bg, #ffffff));
  color: var(--pf-item-text, var(--pf-heading-color, #101522));
  position: relative;
  text-decoration: none;

  img {
    width: 100%;
    height: 15rem;
    object-fit: cover;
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
    color: var(--pf-text, #47536b);
    overflow-wrap: anywhere;
    word-break: break-word;
  }
`;
