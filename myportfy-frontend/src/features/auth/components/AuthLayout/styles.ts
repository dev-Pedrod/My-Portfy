import styled, { css } from 'styled-components';
import { Link } from 'react-router-dom';

export const Page = styled.main`
  ${({ theme }) => css`
    min-height: 100vh;
    background:
      radial-gradient(
        70rem 46rem at 12% 0%,
        ${theme.colors.pageWash}99 0%,
        transparent 55%
      ),
      ${theme.colors.background};
  `}
`;

export const Split = styled.div`
  ${({ theme }) => css`
    /* Camada própria acima das manchas do cadastro (#681): as
       manchas são posicionadas (fixed, z-index 0) e pintavam sobre
       este conteúdo não-posicionado, lavando o cartão de menta. */
    position: relative;
    z-index: 1;
    display: grid;
    grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
    align-items: center;
    gap: 4.8rem;
    max-width: 116rem;
    margin: 0 auto;
    padding: 2.4rem 2.4rem 6.4rem;

    @media ${theme.media.lteMedium} {
      grid-template-columns: minmax(0, 1fr);
      gap: 2.4rem;
      /* Respiro acima do cartão no celular: com 0 o cartão
         nascia colado na navbar (apontado pelo João em
         2026-12-29, na página do novo e-mail confirmado). */
      padding: 2.4rem 2rem 4.8rem;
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

    /* No celular fica só o formulário (#586). */
    @media ${theme.media.lteMedium} {
      display: none;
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
        ${theme.colors.welcomeArtFrom},
        ${theme.colors.welcomeArtTo}
      );
      opacity: 0.8;
    }

    img {
      position: relative;
      width: 100%;
      max-height: 40rem;
      object-fit: contain;
      animation: welcomeFloat 5s ease-in-out infinite;
    }

    @keyframes welcomeFloat {
      0%,
      100% {
        transform: translateY(0);
      }
      50% {
        transform: translateY(-0.8rem);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      img {
        animation: none;
      }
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
    min-width: 0;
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
    background: ${theme.colors.surfaceMuted};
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

/**
 * Manchas menta orgânicas e desfocadas atrás do cartão (#586):
 * blur forte sobre formas arredondadas irregulares, sem nada
 * dentro do cartão. Opacidades bem baixas, quase um véu: as
 * manchas fortes distraíam da tela (João, 2026-12-30).
 */
export const Blobs = styled.div`
  ${({ theme }) => css`
    position: fixed;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
    z-index: 0;

    span {
      position: absolute;
      border-radius: 46% 54% 52% 48% / 44% 46% 54% 56%;
      background: ${theme.colors.blob};
      filter: blur(6rem);
      opacity: 0.2;
    }

    .blob-a {
      width: 34rem;
      height: 34rem;
      top: -8rem;
      right: 6%;
    }

    .blob-b {
      width: 26rem;
      height: 26rem;
      bottom: -6rem;
      left: 4%;
      background: ${theme.colors.blobStrong};
      opacity: 0.12;
    }

    .blob-c {
      width: 18rem;
      height: 18rem;
      top: 42%;
      right: -4rem;
      opacity: 0.15;
    }
  `}
`;
