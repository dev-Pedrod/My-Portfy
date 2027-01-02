import styled, { css } from 'styled-components';

export const Section = styled.section`
  ${({ theme }) => css`
    background: ${theme.colors.background};
    scroll-margin-top: 7.2rem;
  `}
`;

export const Inner = styled.div`
  ${({ theme }) => css`
    max-width: 124rem;
    margin: 0 auto;
    padding: 6.4rem 2.4rem 7.2rem;
    text-align: center;

    @media ${theme.media.lteMedium} {
      padding: 4.8rem 2rem;
    }
  `}
`;

export const Eyebrow = styled.p`
  ${({ theme }) => css`
    color: ${theme.colors.mintDark};
    font-family: ${theme.font.family.heading};
    font-size: 1.3rem;
    font-weight: ${theme.font.weight.bold};
    letter-spacing: 0.14em;
    text-transform: uppercase;
  `}
`;

export const Title = styled.h2`
  ${({ theme }) => css`
    margin-top: 1.2rem;
    font-size: clamp(3rem, 3.6vw, 4.2rem);
    font-weight: 800;
    color: ${theme.colors.navy};
  `}
`;

export const Subtitle = styled.p`
  ${({ theme }) => css`
    margin: 1.6rem auto 0;
    max-width: 56rem;
    font-size: 1.7rem;
    line-height: 1.6;
    color: ${theme.colors.textMuted};
  `}
`;

export const Grid = styled.div`
  ${({ theme }) => css`
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 2.4rem;
    margin-top: 4.8rem;
    text-align: left;

    @media (max-width: 1024px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    @media ${theme.media.lteMedium} {
      grid-template-columns: 1fr;
    }
  `}
`;

export const Card = styled.article`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    height: 100%;
    overflow: hidden;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 2rem;
    background: ${theme.colors.surface};
    box-shadow: ${theme.shadows.card};
    transition: ${theme.transitions.fast};

    &:hover {
      box-shadow: ${theme.shadows.cardHover};
    }
  `}
`;

export const Preview = styled.div`
  ${({ theme }) => css`
    position: relative;
    background: linear-gradient(
      135deg,
      ${theme.colors.mintSoft},
      ${theme.colors.surface}
    );
    padding: 1.6rem 1.6rem 0;

    img {
      display: block;
      width: 100%;
      height: 16rem;
      object-fit: contain;
    }
  `}
`;

export const PreviewBar = styled.div`
  ${({ theme }) => css`
    display: flex;
    gap: 0.6rem;
    margin-bottom: 1rem;

    span {
      width: 1rem;
      height: 1rem;
      border-radius: 50%;
      background: ${theme.colors.mintStrong};

      &:first-child {
        background: ${theme.colors.crimson};
      }

      &:nth-child(2) {
        background: ${theme.colors.amberDot};
      }
    }
  `}
`;

export const Favorite = styled.span`
  ${({ theme }) => css`
    position: absolute;
    top: 1.2rem;
    right: 1.2rem;
    display: inline-flex;
    padding: 0.8rem;
    border-radius: 50%;
    background: ${theme.colors.surface};
    color: ${theme.colors.crimson};
    box-shadow: ${theme.shadows.card};
    font-size: 1.4rem;
  `}
`;

export const CardBody = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: flex-start;
    padding: 2rem;

    h3 {
      font-size: 1.9rem;
      font-weight: ${theme.font.weight.bold};
      color: ${theme.colors.navy};
    }

    p {
      margin-top: 0.8rem;
      font-size: 1.45rem;
      line-height: 1.55;
      color: ${theme.colors.textMuted};
    }
  `}
`;

export const Tags = styled.ul`
  ${({ theme }) => css`
    display: flex;
    flex-wrap: wrap;
    gap: 0.8rem;
    margin-top: 1.6rem;
    list-style: none;

    li {
      padding: 0.4rem 1.1rem;
      border-radius: ${theme.radii.pill};
      background: ${theme.colors.mintSoft};
      color: ${theme.colors.mintDark};
      font-size: 1.25rem;
      font-weight: ${theme.font.weight.semibold};
    }
  `}
`;

const cardActionCss = css`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    gap: 0.8rem;
    min-height: 4.4rem;
    margin-top: auto;
    padding-top: 1.8rem;
    color: ${theme.colors.mintDark};
    font-family: ${theme.font.family.heading};
    font-size: 1.45rem;
    font-weight: ${theme.font.weight.bold};
    text-decoration: none;

    &:hover:not(:disabled) {
      text-decoration: underline;
    }

    &:focus-visible {
      outline: 0.2rem solid ${theme.colors.mintDark};
      outline-offset: 0.3rem;
      border-radius: 0.4rem;
    }
  `}
`;

export const CardLink = styled.a`
  ${cardActionCss}
`;

export const CardButton = styled.button`
  ${cardActionCss}
  border: none;
  background: none;
  padding: 1.8rem 0 0;
  cursor: pointer;

  &:disabled {
    cursor: default;
    opacity: 0.6;
  }
`;
