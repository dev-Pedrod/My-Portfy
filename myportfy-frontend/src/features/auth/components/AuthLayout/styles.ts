import styled, { css } from 'styled-components';
import { Link } from 'react-router-dom';

export const Page = styled.main`
  ${({ theme }) => css`
    min-height: 100vh;
    background:
      radial-gradient(
        70rem 46rem at 12% 0%,
        ${theme.colors.mintSoft} 0%,
        transparent 55%
      ),
      ${theme.colors.background};
  `}
`;

export const TopBar = styled.div`
  ${({ theme }) => css`
    max-width: 124rem;
    margin: 0 auto;
    padding: 2.4rem;

    img {
      height: 3.4rem;
      width: auto;
      display: block;
    }

    @media ${theme.media.lteMedium} {
      padding: 2rem;
    }
  `}
`;

export const Split = styled.div`
  ${({ theme }) => css`
    display: grid;
    grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
    align-items: center;
    gap: 4.8rem;
    max-width: 116rem;
    margin: 0 auto;
    padding: 2.4rem 2.4rem 6.4rem;

    @media ${theme.media.lteMedium} {
      grid-template-columns: 1fr;
      gap: 2.4rem;
      padding: 0 2rem 4.8rem;
    }
  `}
`;

export const Welcome = styled.section`
  ${({ theme }) => css`
    text-align: center;

    h2 {
      margin-top: 2.4rem;
      font-size: clamp(3rem, 3.4vw, 4rem);
      font-weight: 800;
      color: ${theme.colors.navy};
    }

    p {
      margin-top: 1rem;
      font-size: 1.7rem;
      color: ${theme.colors.textMuted};
    }

    @media ${theme.media.lteMedium} {
      h2 {
        margin-top: 1.2rem;
        font-size: 2.4rem;
      }
      p {
        font-size: 1.5rem;
      }
    }
  `}
`;

export const WelcomeArt = styled.div`
  ${({ theme }) => css`
    position: relative;
    padding: 3.2rem;

    &::before {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: 46% 54% 52% 48% / 44% 46% 54% 56%;
      background: linear-gradient(
        135deg,
        ${theme.colors.mintSoft},
        ${theme.colors.mint}
      );
      opacity: 0.8;
    }

    img {
      position: relative;
      width: 100%;
      max-height: 40rem;
      object-fit: contain;
    }

    @media ${theme.media.lteMedium} {
      padding: 1.2rem;
      img {
        max-height: 14rem;
      }
    }
  `}
`;

export const Dots = styled.div`
  ${({ theme }) => css`
    display: flex;
    justify-content: center;
    gap: 0.8rem;
    margin-top: 2.4rem;

    span {
      width: 0.9rem;
      height: 0.9rem;
      border-radius: 50%;
      background: ${theme.colors.border};

      &.active {
        width: 2.4rem;
        border-radius: ${theme.radii.pill};
        background: ${theme.colors.mintStrong};
      }
    }
  `}
`;

export const Card = styled.section`
  ${({ theme }) => css`
    padding: 3.6rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 2.4rem;
    background: ${theme.colors.surface};
    box-shadow: ${theme.shadows.cardHover};

    @media ${theme.media.lteMedium} {
      padding: 2.4rem 2rem;
    }
  `}
`;

export const Tabs = styled.nav`
  ${({ theme }) => css`
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.4rem;
    padding: 0.4rem;
    margin-bottom: 2.8rem;
    border-radius: 1.4rem;
    background: ${theme.colors.mediumGray};
  `}
`;

export const Tab = styled(Link)<{ $active?: boolean }>`
  ${({ theme, $active }) => css`
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 4.4rem;
    padding: 0 1.1rem;
    border-radius: 1rem;
    background: ${$active ? theme.colors.mint : 'transparent'};
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.heading};
    font-size: 1.5rem;
    font-weight: ${theme.font.weight.bold};
    text-align: center;
    text-decoration: none;
    transition: ${theme.transitions.fast};

    &:hover {
      background: ${$active ? theme.colors.mint : theme.colors.mintSoft};
    }
  `}
`;
