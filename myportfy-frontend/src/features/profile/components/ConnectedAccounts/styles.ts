import styled, { css } from 'styled-components';

export const List = styled.ul`
  display: grid;
  gap: 0.8rem;
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const Item = styled.li`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: 1.2rem;
    padding: 1rem 1.2rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 1.2rem;
    background: ${theme.colors.background};
    box-sizing: border-box;
  `}
`;

export const IconBadge = styled.span`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 4rem;
    height: 4rem;
    border-radius: 50%;
    background: ${theme.colors.mintSoft};
    color: ${theme.colors.navy};
    font-size: 2rem;
    flex-shrink: 0;
  `}
`;

export const Details = styled.div`
  flex: 1;
  min-width: 0;
`;

export const ProviderName = styled.p`
  ${({ theme }) => css`
    margin: 0;
    font-size: 1.5rem;
    font-weight: 600;
    color: ${theme.colors.navy};
  `}
`;

export const Meta = styled.p`
  ${({ theme }) => css`
    margin: 0.2rem 0 0;
    font-size: 1.3rem;
    color: ${theme.colors.textMuted};
    overflow-wrap: anywhere;
  `}
`;

export const ActionButton = styled.button`
  ${({ theme }) => css`
    padding: 0.8rem 1.4rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 1rem;
    background: transparent;
    color: ${theme.colors.navy};
    font-size: 1.4rem;
    font-weight: 600;
    cursor: pointer;
    flex-shrink: 0;

    &:hover:not(:disabled) {
      background: ${theme.colors.mintSoft};
    }

    &:disabled {
      opacity: 0.6;
      cursor: wait;
    }
  `}
`;

export const ConnectLink = styled.a`
  ${({ theme }) => css`
    padding: 0.8rem 1.4rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 1rem;
    background: transparent;
    color: ${theme.colors.navy};
    font-size: 1.4rem;
    font-weight: 600;
    text-decoration: none;
    flex-shrink: 0;

    &:hover {
      background: ${theme.colors.mintSoft};
    }
  `}
`;

export const EmptyText = styled.p`
  ${({ theme }) => css`
    margin: 0;
    font-size: 1.4rem;
    line-height: 1.5;
    color: ${theme.colors.textMuted};
  `}
`;

export const ErrorText = styled.p`
  ${({ theme }) => css`
    margin: 0;
    font-size: 1.4rem;
    line-height: 1.5;
    color: ${theme.colors.crimson};
  `}
`;
