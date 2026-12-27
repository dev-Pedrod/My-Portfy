import styled, { css } from 'styled-components';
import { Link } from 'react-router-dom';

import {
  primaryButtonStyles,
  secondaryButtonStyles,
} from '../../shared/ui/styles/button-styles';

export const Hero = styled.section`
  ${({ theme }) => css`
    position: relative;
    overflow: hidden;
    background:
      radial-gradient(
        60rem 40rem at 88% 8%,
        ${theme.colors.mintSoft} 0%,
        transparent 60%
      ),
      ${theme.colors.background};
  `}
`;

export const HeroInner = styled.div`
  ${({ theme }) => css`
    display: grid;
    grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
    align-items: center;
    gap: 4.8rem;
    max-width: 124rem;
    margin: 0 auto;
    padding: 7.2rem 2.4rem 6.4rem;

    @media ${theme.media.lteMedium} {
      grid-template-columns: 1fr;
      gap: 3.2rem;
      padding: 4.8rem 2rem 4rem;
      text-align: left;
    }
  `}
`;

export const Badge = styled.span`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    gap: 0.8rem;
    padding: 0.6rem 1.4rem;
    border-radius: ${theme.radii.pill};
    background: ${theme.colors.mintSoft};
    color: ${theme.colors.mintDark};
    font-family: ${theme.font.family.heading};
    font-size: 1.3rem;
    font-weight: ${theme.font.weight.bold};

    &::before {
      content: '';
      width: 0.8rem;
      height: 0.8rem;
      border-radius: 50%;
      background: ${theme.colors.mintDark};
    }
  `}
`;

export const Headline = styled.h1`
  ${({ theme }) => css`
    margin-top: 2.4rem;
    font-size: clamp(4rem, 5.2vw, 6.4rem);
    font-weight: 800;
    line-height: 1.05;
    letter-spacing: -0.02em;
    color: ${theme.colors.navy};

    em {
      font-style: normal;
      background: linear-gradient(transparent 62%, ${theme.colors.mint} 62%);
      padding: 0 0.4rem;
    }
  `}
`;

export const Subtext = styled.p`
  ${({ theme }) => css`
    margin-top: 2.4rem;
    max-width: 52rem;
    font-size: 1.9rem;
    line-height: 1.6;
    color: ${theme.colors.textMuted};
  `}
`;

export const CtaRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: stretch;
  gap: 1.6rem;
  margin-top: 3.6rem;

  @media (max-width: 480px) {
    flex-direction: column;

    > * {
      width: 100%;
    }
  }
`;

export const PrimaryCta = styled(Link)`
  ${primaryButtonStyles('large')}
  box-shadow: ${({ theme }) => theme.shadows.mintGlow};

  &:hover {
    transform: translateY(-0.2rem);
  }
`;

export const SecondaryCta = styled.a`
  ${secondaryButtonStyles('large')}
`;

export const SocialProof = styled.p`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: 1rem;
    margin-top: 3.2rem;
    font-size: 1.4rem;
    color: ${theme.colors.textMuted};

    strong {
      color: ${theme.colors.navy};
      font-family: ${theme.font.family.heading};
    }

    .stars {
      color: ${theme.colors.star};
      letter-spacing: 0.2rem;
    }
  `}
`;

export const HeroArt = styled.div`
  ${({ theme }) => css`
    position: relative;
    padding: 3.2rem;

    &::before {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: 42% 58% 55% 45% / 48% 42% 58% 52%;
      background: linear-gradient(
        135deg,
        ${theme.colors.mintSoft},
        ${theme.colors.mint}
      );
      opacity: 0.75;
    }

    img {
      position: relative;
      width: 100%;
      max-height: 46rem;
      object-fit: contain;
    }

    @media ${theme.media.lteMedium} {
      padding: 2rem;
      img {
        max-height: 32rem;
      }
    }
  `}
`;

export const FloatingCard = styled.div<{
  $top?: string;
  $left?: string;
  $right?: string;
  $bottom?: string;
}>`
  ${({ theme, $top, $left, $right, $bottom }) => css`
    position: absolute;
    top: ${$top ?? 'auto'};
    left: ${$left ?? 'auto'};
    right: ${$right ?? 'auto'};
    bottom: ${$bottom ?? 'auto'};
    z-index: 2;
    display: flex;
    align-items: center;
    gap: 0.8rem;
    padding: 1rem 1.6rem;
    border-radius: 1.4rem;
    background: ${theme.colors.surface};
    box-shadow: ${theme.shadows.cardHover};
    font-family: ${theme.font.family.heading};
    font-size: 1.3rem;
    font-weight: ${theme.font.weight.semibold};
    color: ${theme.colors.navy};

    svg {
      color: ${theme.colors.crimson};
      font-size: 1.8rem;
    }

    @media ${theme.media.lteMedium} {
      display: none;
    }
  `}
`;

export const AboutSection = styled.section`
  ${({ theme }) => css`
    background: ${theme.colors.surface};
    border-top: 0.1rem solid ${theme.colors.border};
  `}
`;

export const AboutInner = styled.div`
  ${({ theme }) => css`
    display: grid;
    grid-template-columns: 1fr 1fr;
    align-items: center;
    gap: 4.8rem;
    max-width: 124rem;
    margin: 0 auto;
    padding: 7.2rem 2.4rem;

    img {
      width: 100%;
      max-height: 38rem;
      object-fit: contain;
    }

    @media ${theme.media.lteMedium} {
      grid-template-columns: 1fr;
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

export const SectionTitle = styled.h2`
  ${({ theme }) => css`
    margin-top: 1.2rem;
    font-size: clamp(3rem, 3.6vw, 4.2rem);
    font-weight: 800;
    line-height: 1.15;
    color: ${theme.colors.navy};
  `}
`;

export const SectionText = styled.p`
  ${({ theme }) => css`
    margin-top: 1.8rem;
    font-size: 1.7rem;
    line-height: 1.65;
    color: ${theme.colors.textMuted};
  `}
`;
