import styled, { css } from 'styled-components';
import { Link } from 'react-router-dom';

/** Perfil público social: identidade clara menta/navy. */
export const Page = styled.main`
  ${({ theme }) => css`
    max-width: 76rem;
    margin: 0 auto;
    padding: 2.4rem 1.6rem 6.4rem;
    color: ${theme.colors.text};
    font-family: ${theme.font.family.body};

    /* Mobile full-bleed (#673): sem padding lateral; as faixas e
       os títulos ganham o respiro interno de 1.6rem. */
    @media (max-width: 820px) {
      padding-left: 0;
      padding-right: 0;
    }
  `}
`;

export const Header = styled.section`
  ${({ theme }) => css`
    display: flex;
    flex-wrap: wrap;
    gap: 2rem;
    align-items: center;
    padding: 2.4rem;
    background: ${theme.colors.surface};
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 1.6rem;

    @media (max-width: 820px) {
      padding: 2.4rem 1.6rem;
      border-left: none;
      border-right: none;
      border-radius: 0;
    }
  `}
`;

export const Tabs = styled.div`
  display: flex;
  gap: 1.6rem;
  margin-top: 1.6rem;
  border-bottom: 0.1rem solid ${({ theme }) => theme.colors.border};

  @media (max-width: 820px) {
    padding: 0 1.6rem;
  }
`;

export const TabButton = styled.button<{ $active?: boolean }>`
  ${({ theme, $active }) => css`
    min-height: 4.4rem;
    padding: 0.4rem 0.2rem;
    border: none;
    border-bottom: 0.25rem solid
      ${$active ? theme.colors.mintStrong : 'transparent'};
    background: none;
    color: ${$active ? theme.colors.navy : theme.colors.textMuted};
    font-family: ${theme.font.family.heading};
    font-size: 1.45rem;
    font-weight: ${$active ? 800 : 600};
    cursor: pointer;
  `}
`;

export const Avatar = styled.img`
  width: 10rem;
  height: 10rem;
  border-radius: 50%;
  object-fit: cover;
  flex: none;
`;

export const Identity = styled.div`
  ${({ theme }) => css`
    flex: 1 1 24rem;
    min-width: 0;

    h1 {
      font-family: ${theme.font.family.heading};
      font-size: 2.6rem;
      color: ${theme.colors.navy};
      margin: 0;
      overflow-wrap: anywhere;
    }
  `}
`;

export const Username = styled.p`
  ${({ theme }) => css`
    margin: 0.2rem 0 0;
    color: ${theme.colors.mintDark};
    font-weight: 700;
  `}
`;

export const Headline = styled.p`
  ${({ theme }) => css`
    margin: 0.8rem 0 0;
    color: ${theme.colors.textMuted};
    overflow-wrap: anywhere;
  `}
`;

export const Counters = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 1.6rem;
  margin-top: 1.2rem;
`;

export const Counter = styled.button`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: baseline;
    gap: 0.5rem;
    padding: 0.4rem 0.2rem;
    border: none;
    background: none;
    cursor: pointer;
    font-family: ${theme.font.family.body};
    font-size: 1.4rem;
    color: ${theme.colors.textMuted};

    strong {
      font-family: ${theme.font.family.heading};
      font-size: 1.6rem;
      color: ${theme.colors.navy};
    }

    &:hover,
    &:focus-visible {
      color: ${theme.colors.mintDark};
      text-decoration: underline;
    }
  `}
`;

export const Actions = styled.div<{ $own?: boolean }>`
  ${({ theme, $own }) => css`
    display: flex;
    flex-wrap: ${$own ? 'nowrap' : 'wrap'};
    align-items: center;
    gap: ${$own ? '2rem' : '1rem'};

    /* No próprio perfil, as ações são links de texto numa linha só
       (#675): em tela estreita a fonte e o respiro descem um degrau
       para os três rótulos caberem inteiros. */
    ${
      $own &&
      css`
        @media ${theme.media.lteMedium} {
          gap: 1.6rem;
        }
      `
    }
  `}
`;

/**
 * Ação do próprio perfil como link de texto (#675): sem pílula,
 * borda ou fundo — navy, Open Sans semibold, sublinhado no
 * hover/foco e área de toque de 4.4rem mesmo sem a caixa.
 */
export const ActionLink = styled(Link)`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    min-height: 4.4rem;
    padding: 0.8rem 0;
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.body};
    font-weight: ${theme.font.weight.semibold};
    font-size: 1.45rem;
    white-space: nowrap;
    text-decoration: none;

    &:hover,
    &:focus-visible {
      text-decoration: underline;
    }

    @media ${theme.media.lteMedium} {
      font-size: 1.3rem;
    }
  `}
`;

export const PortfolioLink = styled(Link)`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    min-height: 4rem;
    padding: 0.8rem 1.8rem;
    border-radius: 999px;
    border: 0.1rem solid ${theme.colors.navy};
    background: transparent;
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.heading};
    font-weight: 700;
    font-size: 1.5rem;
    text-decoration: none;

    &:hover,
    &:focus-visible {
      background: ${theme.colors.mintSoft};
      text-decoration: underline;
    }
  `}
`;

export const BackButton = styled.button`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    margin-bottom: 1.6rem;
    padding: 0.6rem 1.2rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 999px;
    background: ${theme.colors.surface};
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.body};
    font-size: 1.4rem;
    font-weight: 700;
    cursor: pointer;

    &:hover,
    &:focus-visible {
      background: ${theme.colors.mintSoft};
    }
  `}
`;

export const SectionTitle = styled.h2`
  ${({ theme }) => css`
    font-family: ${theme.font.family.heading};
    font-size: 2rem;
    color: ${theme.colors.navy};
    margin: 2.8rem 0 1.6rem;

    @media (max-width: 820px) {
      padding: 0 1.6rem;
    }
  `}
`;

export const PostList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1.6rem;
`;

export const Message = styled.p`
  ${({ theme }) => css`
    color: ${theme.colors.textMuted};
    font-size: 1.5rem;
    text-align: center;
    padding: 3.2rem 1.6rem;
  `}
`;

export const LoadMore = styled.button`
  ${({ theme }) => css`
    align-self: center;
    min-height: 4rem;
    padding: 0.8rem 2rem;
    border-radius: 999px;
    border: 0.1rem solid ${theme.colors.border};
    background: ${theme.colors.surface};
    color: ${theme.colors.navy};
    font-weight: 700;
    font-size: 1.4rem;
    cursor: pointer;

    &:hover:not(:disabled),
    &:focus-visible:not(:disabled) {
      background: ${theme.colors.mintSoft};
    }

    &:disabled {
      color: ${theme.colors.disabledText};
      cursor: wait;
    }
  `}
`;

export const ActivityList = styled.ul`
  ${({ theme }) => css`
    list-style: none;
    margin: 0;
    padding: 0;
    background: ${theme.colors.surface};
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 1.6rem;
    overflow: hidden;

    @media (max-width: 820px) {
      border-left: none;
      border-right: none;
      border-radius: 0;
    }
  `}
`;

export const ActivityPost = styled.div`
  flex-basis: 100%;
  min-width: 0;
`;

export const ActivityItem = styled.li`
  ${({ theme }) => css`
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 1.2rem;
    padding: 1.4rem 1.8rem;
    font-size: 1.5rem;

    & + & {
      border-top: 0.1rem solid ${theme.colors.border};
    }

    svg {
      flex: none;
      color: ${theme.colors.mintDark};
      font-size: 1.8rem;
    }

    a {
      color: ${theme.colors.navy};
      font-weight: 700;
      text-decoration: none;
      overflow-wrap: anywhere;
    }

    a:hover,
    a:focus-visible {
      text-decoration: underline;
    }

    small {
      display: block;
      color: ${theme.colors.textMuted};
      font-size: 1.3rem;
    }
  `}
`;
