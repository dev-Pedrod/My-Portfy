import styled, { css } from 'styled-components';

import { chipButtonStyles } from '../../../../shared/ui/styles/button-styles';

export const Main = styled.main`
  ${({ theme }) => css`
    max-width: 132rem;
    margin: 0 auto;
    padding: 2.4rem 2.4rem 6.4rem;

    @media ${theme.media.lteMedium} {
      padding: 1.6rem 1.6rem 4.8rem;
    }

    /* Feed mobile sem margens laterais (#673): a coluna ocupa a
       tela toda; o respiro vira interno de cada bloco. Sem respiro
       também no topo (#1016): a barra de abas encosta na navbar,
       sem faixa do fundo entre elas. */
    @media (max-width: 820px) {
      padding-top: 0;
      padding-left: 0;
      padding-right: 0;
    }
  `}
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

  @media (max-width: 1180px) {
    grid-template-columns: 24rem minmax(0, 1fr);
  }

  @media (max-width: 820px) {
    grid-template-columns: minmax(0, 1fr);
    /* Coluna única sem respiro (#673): sem o cartão do perfil
       no celular (#974), a coluna de posts é o primeiro bloco. */
    gap: 0;
  }
`;

export const CenterColumn = styled.div`
  ${({ theme }) => css`
    min-width: 0;
    /* Uma coluna contínua: composer e publicações na mesma superfície. */
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 2rem;
    background: ${theme.colors.surface};
    padding: 1.6rem 0 0;
    overflow: hidden;

    @media (max-width: 820px) {
      /* Sem o respiro do topo (#1016): a FilterBar é o primeiro
         bloco da coluna e encosta na navbar; o respiro interno
         dos blocos seguintes não muda. */
      padding-top: 0;
      border-radius: 0;
      border-left: none;
      border-right: none;
    }
  `}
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

/* Cartão só do desktop: no celular (≤820px) ele nem monta (#974). */
export const ProfileCard = styled(SideCard)`
  text-align: center;
`;

export const ProfileAvatar = styled.img`
  ${({ theme }) => css`
    width: 8.8rem;
    height: 8.8rem;
    border-radius: 50%;
    object-fit: cover;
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

export {
  FilterBar,
  ScopeSwitch,
  ScopeOption,
  SortTabs,
  SortSelect,
  SortSelectButton,
  SortMenu,
  SortMenuItem,
} from './filter-styles';

export {
  CategoryList,
  EmptyFollowing,
  SuggestionItem,
  SuggestionList,
} from './suggestion-styles';
