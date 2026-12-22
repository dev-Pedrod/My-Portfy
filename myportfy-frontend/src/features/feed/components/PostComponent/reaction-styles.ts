import styled, { css } from 'styled-components';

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
    &:hover {
      background: ${theme.colors.mintSoft};
    }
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
