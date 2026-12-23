import styled, { css } from 'styled-components';

export const PostOptionsDiv = styled.div`
  ${({ theme }) => css`
    position: relative;
    flex-shrink: 0;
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
  align-items: center;
  gap: 0.8rem;
  padding: 0.8rem 1rem;
  border: 0;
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
    display: ${$isOpen ? 'flex' : 'none'};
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

export const PostOptionsList = styled.ul`
  display: flex;
  flex-direction: column;
  padding: 0.8rem;
  gap: 0.4rem;
`;

export const PostOptionsItem = styled.li`
  display: inline-flex;
  align-items: center;
  gap: 0.8rem;
  padding: 0.8rem 1rem;
  border-radius: 0.8rem;
  color: ${({ theme }) => theme.colors.navy};
  font-size: 2rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s ease;
  list-style: none;

  svg {
    width: 2rem;
    height: 2rem;
  }

  &:hover {
    background: ${({ theme }) => theme.colors.mintSoft};
  }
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
