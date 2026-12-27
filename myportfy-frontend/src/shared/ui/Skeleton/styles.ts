import styled, { css, keyframes } from 'styled-components';

const pulse = keyframes`
  0% { opacity: 1; }
  50% { opacity: 0.45; }
  100% { opacity: 1; }
`;

export const Block = styled.div<{
  $w?: string;
  $h?: string;
  $round?: boolean;
}>`
  ${({ theme, $w, $h, $round }) => css`
    width: ${$w ?? '100%'};
    height: ${$h ?? '1.4rem'};
    border-radius: ${$round ? '50%' : '0.6rem'};
    background: ${theme.colors.skeletonBase};
    animation: ${pulse} 1.4s ease-in-out infinite;
    flex: none;
  `}
`;

export const Row = styled.div<{ $gap?: string }>`
  ${({ $gap }) => css`
    display: flex;
    align-items: center;
    gap: ${$gap ?? '1.2rem'};
  `}
`;

export const Column = styled.div<{ $gap?: string }>`
  ${({ $gap }) => css`
    display: flex;
    flex-direction: column;
    gap: ${$gap ?? '0.8rem'};
    flex: 1;
    min-width: 0;
  `}
`;

/** Mesmo respiro e separador do PostComponent: o skeleton é o
 * pré-componente da região, no formato do conteúdo real. */
export const PostFrame = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    gap: 1.2rem;
    border-bottom: 0.3rem solid ${theme.colors.border};
    padding: 2rem 0 0.8rem;
  `}
`;

export const CommentFrame = styled.div`
  display: flex;
  gap: 1rem;
  padding: 1.2rem 0;
`;

/** Linha de pessoa da folha de reações: mesmo respiro da linha real. */
export const ReactorFrame = styled.div`
  display: flex;
  align-items: center;
  gap: 1.2rem;
  padding: 0.8rem 1.6rem;
`;

/**
 * Placeholder da foto do post: o mesmo quadrado (1:1) e o mesmo
 * respiro da capa real do feed — a altura do post já nasce
 * conhecida, sem salto quando a foto chega. No celular é
 * full-bleed como a capa (#673).
 */
export const MediaBlock = styled.div`
  ${({ theme }) => css`
    margin: 0 2rem;
    aspect-ratio: 1 / 1;
    border-radius: 1.2rem;
    background: ${theme.colors.skeletonBase};
    animation: ${pulse} 1.4s ease-in-out infinite;

    @media (max-width: 820px) {
      margin: 0;
      border-radius: 0;
    }
  `}
`;

export const VisuallyHidden = styled.span`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
`;
