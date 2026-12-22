import { Link } from 'react-router-dom';
import styled, { css } from 'styled-components';

export const Main = styled.main`
  max-width: 96rem;
  margin: 0 auto;
  padding: 3.2rem 2.4rem 6.4rem;
`;

export const Title = styled.h1`
  ${({ theme }) => css`
    font-family: ${theme.font.family.heading};
    color: ${theme.colors.navy};
    font-size: 3.2rem;
    margin-bottom: 0.8rem;
  `}
`;

export const Subtitle = styled.p`
  ${({ theme }) => css`
    color: ${theme.colors.textMuted};
    font-size: 1.6rem;
    margin-bottom: 2.4rem;
  `}
`;

export const Form = styled.form`
  ${({ theme }) => css`
    display: flex;
    gap: 1.2rem;
    margin-bottom: 2.4rem;

    input {
      flex: 1;
      min-width: 0;
      height: ${theme.controls.large};
      padding: 0 1.8rem;
      border: 0.1rem solid ${theme.colors.border};
      border-radius: ${theme.radii.pill};
      background: ${theme.colors.surface};
      color: ${theme.colors.text};
      font-size: 1.6rem;
    }
    input:focus {
      outline: none;
      border-color: ${theme.colors.mintDark};
      box-shadow: ${theme.shadows.focus};
    }
    button {
      height: ${theme.controls.large};
      padding: 0 2.4rem;
      border: 0;
      border-radius: ${theme.radii.pill};
      background: ${theme.colors.mintStrong};
      color: ${theme.colors.navy};
      font-weight: 700;
      font-size: 1.55rem;
      cursor: pointer;
    }
  `}
`;

export const Tabs = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  margin-bottom: 2.4rem;
`;

export const Tab = styled.button<{ $active?: boolean }>`
  ${({ theme, $active }) => css`
    height: ${theme.controls.medium};
    padding: 0 1.8rem;
    border-radius: ${theme.radii.pill};
    border: 0.1rem solid
      ${$active ? theme.colors.mintDark : theme.colors.border};
    background: ${$active ? theme.colors.mint : theme.colors.surface};
    color: ${theme.colors.navy};
    font-weight: ${$active ? 700 : 500};
    font-size: 1.5rem;
    cursor: pointer;
  `}
`;

export const Section = styled.section`
  margin-bottom: 3.2rem;
  h2 {
    font-size: 2rem;
    margin-bottom: 1.6rem;
  }
`;

export const Card = styled.article`
  ${({ theme }) => css`
    display: flex;
    gap: 1.6rem;
    align-items: flex-start;
    padding: 2rem;
    margin-bottom: 1.2rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 2rem;
    background: ${theme.colors.surface};
    box-shadow: ${theme.shadows.card};

    > div {
      flex: 1;
      min-width: 0;
    }
    img {
      width: 5.6rem;
      height: 5.6rem;
      border-radius: 50%;
      object-fit: cover;
      flex-shrink: 0;
    }
    h3 {
      font-size: 1.7rem;
      margin-bottom: 0.4rem;
    }
    h3 a {
      color: ${theme.colors.navy};
      text-decoration: none;
    }
    h3 a:hover {
      color: ${theme.colors.mintDark};
    }
    p {
      color: ${theme.colors.textMuted};
      font-size: 1.5rem;
      line-height: 1.5;
    }
  `}
`;

/**
 * Card de postagem: o link do título cobre o card inteiro (stretched
 * link), então clicar em qualquer área abre a publicação no modal.
 * Sem movimento no hover; o link do autor fica acima da área clicável.
 */
export const PostCard = styled(Card)`
  ${({ theme }) => css`
    position: relative;
    cursor: pointer;

    &:hover {
      border-color: ${theme.colors.mintStrong};
    }

    h3 a {
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    h3 a::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: 2rem;
    }

    h3 a:focus-visible {
      outline: none;
    }

    h3 a:focus-visible::after {
      outline: 0.25rem solid ${theme.colors.mintDark};
      outline-offset: 0.3rem;
    }
  `}
`;

export const AuthorLink = styled(Link)`
  position: relative;
  z-index: 1;
`;

export const Meta = styled.p`
  margin-top: 0.6rem;
  font-size: 1.35rem;
`;

export const Message = styled.p`
  ${({ theme }) => css`
    padding: 2.4rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 2rem;
    background: ${theme.colors.surface};
    color: ${theme.colors.textMuted};
    font-size: 1.55rem;
    text-align: center;
  `}
`;

export const Pagination = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1.6rem;
  margin-top: 2.4rem;
  font-size: 1.5rem;

  button {
    height: 4rem;
    padding: 0 1.8rem;
    border-radius: 5rem;
    border: 0.1rem solid ${({ theme }) => theme.colors.border};
    background: ${({ theme }) => theme.colors.surface};
    cursor: pointer;
    font-weight: 600;
  }
  button:disabled {
    opacity: 0.45;
    cursor: default;
  }
`;
