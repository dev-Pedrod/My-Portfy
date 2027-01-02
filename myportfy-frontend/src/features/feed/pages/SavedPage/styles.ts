import { Link } from 'react-router-dom';
import styled, { css } from 'styled-components';

export const Page = styled.main`
  ${({ theme }) => css`
    max-width: 76rem;
    margin: 0 auto;
    padding: 2.4rem 1.6rem 6.4rem;
    color: ${theme.colors.text};
    font-family: ${theme.font.family.body};

    h1 {
      font-family: ${theme.font.family.heading};
      font-size: 2.8rem;
      color: ${theme.colors.navy};
      margin: 0 0 0.8rem;
      /* Título centralizado (#1063, pedido do João ao aprovar o
         print do skeleton de Salvos). */
      text-align: center;
    }

    /* Mobile full-bleed (#673): a página perde o padding lateral
       e título/subtítulo ganham o respiro interno de 1.6rem. */
    @media (max-width: 820px) {
      padding-left: 0;
      padding-right: 0;

      h1 {
        padding: 0 1.6rem;
      }
    }
  `}
`;

export const Subtitle = styled.p`
  ${({ theme }) => css`
    color: ${theme.colors.textMuted};
    font-size: 1.5rem;
    margin: 0 0 2.4rem;
    /* Acompanha o título centralizado (#1063). */
    text-align: center;

    @media (max-width: 820px) {
      padding: 0 1.6rem;
    }
  `}
`;

export const List = styled.div`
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

/* Estado vazio (#1084): ilustração unDraw "Wishlist" no tema
   vigente, o texto de sempre e o link para o feed, conforme o
   desenho aprovado. */
export const EmptyState = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 3.2rem 1.6rem;
`;

export const EmptyIllustration = styled.img`
  width: min(30rem, 78vw);
  height: auto;

  /* No computador, um pouco maior que no celular (#1084). */
  @media (min-width: 821px) {
    width: 34rem;
  }
`;

export const EmptyText = styled.p`
  ${({ theme }) => css`
    color: ${theme.colors.textMuted};
    font-size: 1.5rem;
    line-height: 1.5;
    max-width: 42rem;
    margin: 2.2rem 0 0;
  `}
`;

export const ExploreLink = styled(Link)`
  ${({ theme }) => css`
    margin-top: 1.6rem;
    color: ${theme.colors.navy};
    font-size: 1.5rem;
    font-weight: ${theme.font.weight.semibold};
    text-decoration: underline;
    text-underline-offset: 0.4rem;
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
