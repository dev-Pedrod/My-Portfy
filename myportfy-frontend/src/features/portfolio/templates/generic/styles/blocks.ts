import styled, { css } from 'styled-components';

export const BlockList = styled.div`
  display: grid;
  gap: 1.6rem;
  margin-top: 1.6rem;
  min-width: 0;
`;

export const BlockText = styled.div`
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
    color: var(--pf-text, #47536b);
  }
`;

export const BlockDivider = styled.div`
  hr {
    border: none;
    border-top: 0.2rem solid var(--pf-accent, #5cebae);
    border-radius: 999px;
  }
`;

export const BlockCta = styled.div`
  a,
  span {
    display: inline-flex;
    align-items: center;
    min-height: 4.8rem;
    padding: 0 2.4rem;
    border-radius: 999px;
    background: var(--pf-accent, #a0f3d0);
    color: var(--pf-heading-color, #101522);
    font-weight: 700;
    font-size: 1.55rem;
    text-decoration: none;
  }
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
      color: var(--pf-text, #47536b);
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
  display: grid;
  gap: 1rem;
  overflow: hidden;
  border: 0.1rem solid var(--pf-item-border, #d8e2dc);
  border-radius: 1.6rem;
  background: var(--pf-item-bg, var(--pf-bg, #ffffff));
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
    color: var(--pf-accent, #0e7a4f);
    font-weight: 700;
  }
`;
