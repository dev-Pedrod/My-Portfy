import styled, { css } from "styled-components";

import {
  chipButtonStyles,
  secondaryButtonStyles,
} from "../../assets/styles/button-styles";

export const Main = styled.main`
  ${({ theme }) => css`
    max-width: 132rem;
    margin: 0 auto;
    padding: 4rem 2.4rem 6.4rem;

    @media ${theme.media.lteMedium} {
      padding: 2.8rem 1.6rem 4.8rem;
    }
  `}
`;

export const Header = styled.div`
  ${({ theme }) => css`
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 2.4rem;

    @media ${theme.media.lteMedium} {
      flex-direction: column;
      align-items: flex-start;
    }
  `}
`;

export const Title = styled.h1`
  ${({ theme }) => css`
    font-size: clamp(3.2rem, 4vw, 4.4rem);
    font-weight: 800;
    color: ${theme.colors.navy};
  `}
`;

export const Subtitle = styled.p`
  ${({ theme }) => css`
    margin-top: 0.8rem;
    font-size: 1.6rem;
    color: ${theme.colors.textMuted};
  `}
`;

export const CreateButton = styled.button`
  ${secondaryButtonStyles("medium")}
`;

export const Chips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  margin: 0 0 2.4rem;
`;

export const Chip = styled.button<{ $active?: boolean }>`
  ${({ $active }) => chipButtonStyles(Boolean($active))}
`;

export const Grid = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 2.4rem;
  margin-top: 2.4rem;
  align-items: stretch;
`;

export const FeedMessage = styled.p`
  ${({ theme }) => css`
    margin-top: 2.4rem;
    padding: 2.4rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 2rem;
    background: ${theme.colors.surface};
    color: ${theme.colors.textMuted};
    font-size: 1.55rem;
    text-align: center;
  `}
`;

/* Feed em 3 colunas estilo LinkedIn: perfil | posts | sugestões. */
export const Layout = styled.div`
  display: grid;
  grid-template-columns: 26rem minmax(0, 1fr) 30rem;
  gap: 2.4rem;
  align-items: start;
  margin-top: 3.2rem;

  @media (max-width: 1180px) {
    grid-template-columns: 24rem minmax(0, 1fr);
  }

  @media (max-width: 820px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

export const CenterColumn = styled.div`
  min-width: 0;
`;

export const SideCard = styled.aside`
  ${({ theme }) => css`
    position: sticky;
    top: 9.6rem;
    padding: 2.4rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 2rem;
    background: ${theme.colors.surface};
    box-shadow: ${theme.shadows.card};

    h2 {
      font-size: 1.7rem;
      font-weight: 800;
      color: ${theme.colors.navy};
      margin-bottom: 1.6rem;
    }
  `}
`;

export const RightColumn = styled(SideCard)`
  @media (max-width: 1180px) {
    display: none;
  }
`;

export const ProfileCard = styled(SideCard)`
  text-align: center;

  @media (max-width: 820px) {
    position: static;
  }
`;

export const ProfileAvatar = styled.img`
  ${({ theme }) => css`
    width: 8.8rem;
    height: 8.8rem;
    border-radius: 50%;
    object-fit: cover;
    border: 0.3rem solid ${theme.colors.mint};
    background: ${theme.colors.mintSoft};
  `}
`;

export const ProfileName = styled.p`
  ${({ theme }) => css`
    margin-top: 1.2rem;
    font-family: ${theme.font.family.heading};
    font-size: 1.9rem;
    font-weight: 800;
    color: ${theme.colors.navy};
    overflow-wrap: anywhere;
  `}
`;

export const ProfileUsername = styled.p`
  ${({ theme }) => css`
    margin-top: 0.2rem;
    font-size: 1.4rem;
    color: ${theme.colors.textMuted};
  `}
`;

export const ProfileLinks = styled.nav`
  ${({ theme }) => css`
    display: grid;
    gap: 0.8rem;
    margin-top: 2rem;
    text-align: left;

    a {
      display: flex;
      align-items: center;
      min-height: 4.4rem;
      padding: 0 1.4rem;
      border-radius: 1.2rem;
      font-size: 1.45rem;
      font-weight: 600;
      color: ${theme.colors.navy};
      text-decoration: none;

      &:hover {
        background: ${theme.colors.mintSoft};
      }

      &:focus-visible {
        outline: 0.2rem solid ${theme.colors.mintDark};
        outline-offset: 0.2rem;
      }
    }
  `}
`;

export const SuggestionList = styled.ul`
  display: grid;
  gap: 1.2rem;
  list-style: none;
`;

export const SuggestionItem = styled.li`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: 1rem;
    min-width: 0;

    img {
      width: 4.4rem;
      height: 4.4rem;
      border-radius: 50%;
      object-fit: cover;
      flex-shrink: 0;
      background: ${theme.colors.mintSoft};
    }

    .who {
      min-width: 0;
      flex: 1;
    }

    .name {
      display: block;
      font-size: 1.45rem;
      font-weight: 700;
      color: ${theme.colors.navy};
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .username {
      display: block;
      font-size: 1.3rem;
      color: ${theme.colors.textMuted};
    }

    a {
      flex-shrink: 0;
      font-size: 1.35rem;
      font-weight: 700;
      color: ${theme.colors.mintDark};
      text-decoration: none;

      &:hover {
        text-decoration: underline;
      }
    }
  `}
`;

export const CategoryList = styled.ul`
  display: grid;
  gap: 0.4rem;
  list-style: none;
  margin-bottom: 2.4rem;

  button {
    display: flex;
    justify-content: space-between;
    width: 100%;
    min-height: 4rem;
    padding: 0.8rem 1.2rem;
    border: none;
    border-radius: 1rem;
    background: none;
    font-size: 1.45rem;
    font-weight: 600;
    color: inherit;
    cursor: pointer;
    text-align: left;

    &:hover {
      background: rgba(160, 243, 208, 0.35);
    }
  }
`;
