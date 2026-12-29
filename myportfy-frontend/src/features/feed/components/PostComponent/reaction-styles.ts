import styled, { css } from 'styled-components';

export const MetaRow = styled.div`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: 0.6rem;
    color: ${theme.colors.textMuted};
    /* Ocupa a largura toda da barra: é o que permite o grupo
       da direita (RightActions) colar no canto com margin-left
       auto. */
    flex: 1;
  `}
`;

/* Grupo da direita da barra de ações: salvar, denunciar e as
   ações do autor ficam colados no canto direito da publicação
   (#1066); reações e comentários ficam à esquerda. */
export const RightActions = styled.div`
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin-left: auto;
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

/**
 * Ícone de ação da publicação na linha de ações (#546), no mesmo
 * padrão dos ícones de ação do comentário: discreto, redondo, hover
 * suave; `$danger` pinta de vermelho suave no hover (excluir).
 */
export const IconAction = styled.button<{ $danger?: boolean }>`
  ${({ theme, $danger }) => css`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 4rem;
    height: 4rem;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: ${theme.colors.textMuted};
    font-size: 1.8rem;
    cursor: pointer;
    transition: ${theme.transitions.fast};
    &:hover {
      background: ${theme.colors.mintSoft};
      color: ${$danger ? theme.colors.crimson : theme.colors.navy};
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
    &:hover {
      background: ${theme.colors.mintSoft};
    }
  `}
`;
