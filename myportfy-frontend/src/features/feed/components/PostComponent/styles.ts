import styled, { css } from "styled-components";

export const Container = styled.article`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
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

/**
 * Capa do card: proporção travada em 16/9 com teto de altura, para
 * foto vertical de celular não dominar o feed. A imagem é absoluta
 * (fora do fluxo) — sem isso o tamanho intrínseco da foto esticava
 * o card apesar do aspect-ratio. O espaço já nasce reservado, então
 * não há salto de layout enquanto a imagem carrega.
 * No detalhe (modal) a imagem aparece inteira, sem recorte.
 */
export const Cover = styled.div<{ $detail?: boolean }>`
  ${({ theme, $detail }) => css`
    position: relative;
    overflow: hidden;
    &[role="button"] {
      cursor: pointer;
    }
    ${$detail
      ? css`
          display: flex;
          align-items: center;
          justify-content: center;
          max-height: min(72vh, 64rem);
          background: ${theme.colors.navy};
        `
      : css`
          aspect-ratio: 16 / 9;
          max-height: 42rem;
          background: linear-gradient(
            135deg,
            ${theme.colors.mintSoft},
            ${theme.colors.mint}
          );
        `}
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
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center;
          display: block;
        `}
`;

export const CategoryChip = styled.span<{ $static?: boolean }>`
  ${({ theme, $static }) => css`
    ${$static
      ? css`
          position: static;
        `
      : css`
          position: absolute;
          left: 1.4rem;
          bottom: 1.4rem;
        `}
    padding: 0.5rem 1.2rem;
    border-radius: ${theme.radii.pill};
    background: ${theme.colors.mint};
    color: ${theme.colors.navy};
    font-size: 1.25rem;
    font-weight: ${theme.font.weight.bold};
  `}
`;

export const PostOptionsDiv = styled.div<{ $static?: boolean }>`
  ${({ theme, $static }) => css`
    position: ${$static ? "relative" : "absolute"};
    ${$static
      ? css`
          flex-shrink: 0;
        `
      : css`
          top: 1.2rem;
          right: 1.2rem;
        `}
    display: inline-flex;
    width: 4rem;
    height: 4rem;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.92);
    color: ${theme.colors.navy};
    cursor: pointer;
    box-shadow: ${theme.shadows.card};
  `}
`;

export const PostOptionsButton = styled.button`
  display: inline-flex;
  width: 100%;
  height: 100%;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: inherit;
  cursor: pointer;
  font-size: 2rem;
`;

export const PostOptionsWrapper = styled.div<{ $isOpen: boolean }>`
  ${({ theme, $isOpen }) => css`
    position: absolute;
    top: 4.8rem;
    right: 0;
    z-index: 99;
    display: ${$isOpen ? "flex" : "none"};
    flex-direction: column;
    min-width: 18rem;
    padding: 0.6rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 1.4rem;
    background: ${theme.colors.surface};
    box-shadow: ${theme.shadows.cardHover};
    white-space: nowrap;
  `}
`;

export const DivOptions = styled.button`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: 1rem;
    min-height: 4.4rem;
    padding: 0 1.2rem;
    border-radius: 1rem;
    color: ${theme.colors.navy};
    cursor: pointer;
    width: 100%;
    border: 0;
    background: transparent;
    font: inherit;
    text-align: left;

    &:hover {
      background: ${theme.colors.mintSoft};
    }
  `}
`;

export const DivIcon = styled.span`
  display: inline-flex;
  font-size: 1.9rem;
`;

export const DivText = styled.span`
  font-size: 1.45rem;
  font-weight: 500;
`;

export const TextOnlyHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.2rem;
  padding: 1.4rem 2rem 0;
`;

export const PostContent = styled.div`
  ${({ theme }) => css`
    padding: 2rem 2rem 0;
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
    margin-top: ${$fontSmall ? "0" : "0.8rem"};
    font-size: ${$fontSmall ? "1.3rem" : "1.5rem"};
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
    padding: 1.8rem 2rem 2rem;
  `}
`;

export const AuthorRow = styled.div`
  display: flex;
  align-items: center;
  gap: 1rem;
  min-width: 0;
`;

export const AuthorImage = styled.img`
  ${({ theme }) => css`
    width: 4.2rem;
    height: 4.2rem;
    border-radius: 50%;
    object-fit: cover;
    border: 0.2rem solid ${theme.colors.mint};
    flex-shrink: 0;
  `}
`;

export const AuthorContentDiv = styled.div`
  min-width: 0;
`;

export const AuthorName = styled.p`
  ${({ theme }) => css`
    font-family: ${theme.font.family.heading};
    font-size: 1.45rem;
    font-weight: ${theme.font.weight.bold};
    color: ${theme.colors.navy};
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  `}
`;

export const MetaRow = styled.div`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: 0.6rem;
    color: ${theme.colors.textMuted};
    flex-shrink: 0;
  `}
`;

export const Count = styled.span`
  ${({ theme }) => css`
    font-size: 1.4rem;
    font-weight: ${theme.font.weight.bold};
    color: ${theme.colors.navy};
  `}
`;

export const CommentButton = styled.button`
  ${({ theme }) => css`
    display: inline-flex;
    min-height: 4rem;
    align-items: center;
    gap: 0.5rem;
    padding: 0 1rem;
    border: none;
    border-radius: 1rem;
    background: transparent;
    color: ${theme.colors.textMuted};
    font-size: 1.6rem;
    cursor: pointer;
    transition: ${theme.transitions.fast};
    &:hover {
      background: ${theme.colors.mintSoft};
      color: ${theme.colors.mintDark};
    }
  `}
`;

export const ReactionWrap = styled.div`
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
`;

export const CountButton = styled.button`
  ${({ theme }) => css`
    min-width: 3.2rem;
    height: 4rem;
    padding: 0 0.6rem;
    border: none;
    border-radius: 1rem;
    background: transparent;
    color: ${theme.colors.navy};
    font-size: 1.4rem;
    font-weight: ${theme.font.weight.bold};
    cursor: pointer;
    &:hover { background: ${theme.colors.mintSoft}; }
  `}
`;

export const ReactorsList = styled.div`
  ${({ theme }) => css`
    position: absolute;
    bottom: 4.6rem;
    left: 0;
    z-index: 90;
    min-width: 24rem;
    max-height: 28rem;
    overflow-y: auto;
    padding: 0.8rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 1.4rem;
    background: ${theme.colors.surface};
    box-shadow: ${theme.shadows.cardHover};
  `}
`;

export const ReactorItem = styled.p`
  ${({ theme }) => css`
    padding: 0.6rem 0.8rem;
    font-size: 1.4rem;
    color: ${theme.colors.navy};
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
