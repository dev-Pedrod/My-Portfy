import styled, { css } from 'styled-components';

export const Container = styled.article`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    /* Coluna contínua: sem card/sombra por publicação; entre posts,
       uma faixa cinza de 3px separa as publicações. */
    border-bottom: 0.3rem solid ${theme.colors.border};
    background: transparent;
    padding: 2rem 0 0.8rem;
  `}
`;

/**
 * Capa do card: desde a #709 a moldura segue o formato natural da
 * foto — nenhuma foto é cortada no feed. O teto é ~85% da altura
 * da janela; foto extrema que bate no teto aparece inteira e
 * centrada, com a moldura abraçando a foto (sem preenchimento:
 * nada de faixa navy nem fundo desfocado). No detalhe vale a
 * mesma regra, com o teto próprio do modal.
 * A galeria define a moldura pela primeira foto (o carrossel
 * passa o aspect-ratio inline); as demais aparecem inteiras
 * dentro dela (contain).
 */
export const Cover = styled.div<{ $detail?: boolean; $gallery?: boolean }>`
  ${({ $detail, $gallery }) => css`
    position: relative;
    overflow: hidden;
    margin: 1.6rem 2rem 0;
    border-radius: 1.2rem;
    /* No celular a imagem é full-bleed (#673): borda a borda, sem
       margem lateral nem raio — no feed e no detalhe. */
    @media (max-width: 820px) {
      margin: 1.6rem 0 0;
      border-radius: 0;
    }
    &[role='button'] {
      cursor: pointer;
    }
    ${
      $detail &&
      !$gallery &&
      css`
        display: flex;
        align-items: center;
        justify-content: center;
        max-height: min(72vh, 64rem);
      `
    }
    ${
      $gallery &&
      css`
        /* A altura vem do aspect-ratio da primeira foto (inline);
         o teto segura fotos extremas sem cortar. */
        max-height: 85vh;
      `
    }
  `}
`;

export const PostImage = styled.img<{ $detail?: boolean }>`
  ${({ $detail }) =>
    $detail
      ? css`
          display: block;
          max-width: 100%;
          width: auto;
          height: auto;
          max-height: min(72vh, 64rem);
          object-fit: contain;
        `
      : css`
          display: block;
          width: 100%;
          height: auto;
          max-height: 85vh;
          object-fit: contain;
        `}
`;

export const TextOnlyHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.2rem;
  padding: 1.4rem 2rem 0;

  @media (max-width: 820px) {
    padding: 1.4rem 1.6rem 0;
  }
`;

export const PostContent = styled.div`
  ${({ theme }) => css`
    padding: 1.2rem 2rem 0;

    @media (max-width: 820px) {
      padding: 1.2rem 1.6rem 0;
    }
  `}
`;

export const H2 = styled.h2`
  ${({ theme }) => css`
    font-size: 1.9rem;
    font-weight: ${theme.font.weight.bold};
    line-height: 1.3;
    color: ${theme.colors.navy};
    word-wrap: break-word;
  `}
`;

export const Texts = styled.p<{ $fontSmall?: boolean }>`
  ${({ theme, $fontSmall }) => css`
    margin-top: ${$fontSmall ? '0' : '0.8rem'};
    font-size: ${$fontSmall ? '1.3rem' : '1.5rem'};
    line-height: 1.55;
    color: ${theme.colors.textMuted};
    word-wrap: break-word;
    white-space: pre-line;
  `}
`;

export const ShowMore = styled.button`
  ${({ theme }) => css`
    margin-left: 0.2rem;
    padding: 0.6rem 0.4rem;
    border: none;
    background: none;
    color: ${theme.colors.mintDark};
    font-size: 1.4rem;
    font-weight: ${theme.font.weight.bold};
    cursor: pointer;

    &:hover {
      text-decoration: underline;
    }
  `}
`;

export const BottomDiv = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 1.2rem;
    margin-top: auto;
    padding: 1.2rem 2rem 1.2rem;

    @media (max-width: 820px) {
      padding: 1.2rem 1.6rem;
    }
  `}
`;

export const TitleButton = styled.button`
  display: block;
  padding: 0;
  border: 0;
  background: none;
  text-align: left;
  cursor: pointer;
`;

export const HiddenNotice = styled.p`
  ${({ theme }) => css`
    margin: 1.6rem 1.6rem 0;
    padding: 1.2rem 1.6rem;
    border-radius: 1.2rem;
    background: ${theme.colors.mintSoft};
    color: ${theme.colors.navy};
    font-size: 1.4rem;
    line-height: 1.5;
  `}
`;

export {
  AuthorRow,
  AuthorImage,
  AuthorContentDiv,
  AuthorName,
} from './author-styles';

export {
  MetaRow,
  Count,
  CommentButton,
  IconAction,
  ReactionWrap,
  CountButton,
  ReactorsList,
  ReactorItem,
} from './reaction-styles';
