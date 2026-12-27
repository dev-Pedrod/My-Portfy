import styled, { css } from 'styled-components';

export const Art = styled.img`
  display: block;
  width: 24rem;
  max-width: 80vw;
  height: auto;
  margin: 0 auto 2.4rem;
`;

export const Wrap = styled.main`
  ${({ theme }) => css`
    max-width: 72rem;
    margin: 0 auto;
    padding: 8rem 2.4rem;
    text-align: center;

    h1 {
      font-family: ${theme.font.family.heading};
      font-size: 3.2rem;
      color: ${theme.colors.navy};
      margin-bottom: 1.6rem;
    }

    p {
      font-size: 1.6rem;
      line-height: 1.6;
      color: ${theme.colors.textMuted};
      margin-bottom: 2.4rem;
    }

    a {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 4.4rem;
      padding: 0 2.4rem;
      border-radius: ${theme.radii.pill};
      background: ${theme.colors.mintStrong};
      color: ${theme.colors.navy};
      font-family: ${theme.font.family.heading};
      font-size: 1.5rem;
      font-weight: ${theme.font.weight.bold};
      text-decoration: none;
    }
  `}
`;
