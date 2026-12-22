import styled, { css } from 'styled-components';

export const Section = styled.div`
  margin-top: 2rem;

  &:first-of-type {
    margin-top: 0;
  }
`;

export const SectionTitle = styled.h3`
  ${({ theme }) => css`
    margin: 0 0 0.4rem;
    font-family: ${theme.font.family.heading};
    font-size: 1.6rem;
    color: ${theme.colors.navy};
  `}
`;

export const SectionText = styled.p`
  ${({ theme }) => css`
    margin: 0 0 1.2rem;
    font-size: 1.4rem;
    line-height: 1.5;
    color: ${theme.colors.textMuted};
  `}
`;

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

    img {
      width: 4.4rem;
      height: 4.4rem;
      border-radius: 50%;
      object-fit: cover;
      background: ${theme.colors.mintSoft};
      flex-shrink: 0;
    }
  `}
`;

export const Person = styled.div`
  flex: 1;
  min-width: 0;
`;

export const Name = styled.p`
  ${({ theme }) => css`
    margin: 0;
    font-family: ${theme.font.family.heading};
    font-size: 1.45rem;
    font-weight: ${theme.font.weight.semibold};
    color: ${theme.colors.navy};
    overflow-wrap: anywhere;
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

export const UndoButton = styled.button`
  ${({ theme }) => css`
    min-height: 4rem;
    padding: 0 1.6rem;
    border-radius: 999px;
    border: 0.15rem solid ${theme.colors.mintStrong};
    background: ${theme.colors.surface};
    color: ${theme.colors.mintDark};
    font-family: ${theme.font.family.heading};
    font-size: 1.35rem;
    font-weight: ${theme.font.weight.semibold};
    cursor: pointer;
    white-space: nowrap;

    &:hover:not(:disabled),
    &:focus-visible:not(:disabled) {
      background: ${theme.colors.mintSoft};
    }

    &:focus-visible {
      outline: 0.3rem solid ${theme.colors.focusRing};
      outline-offset: 0.2rem;
    }

    &:disabled {
      opacity: 0.65;
      cursor: wait;
    }
  `}
`;

export const Empty = styled.p`
  ${({ theme }) => css`
    margin: 0;
    padding: 1.2rem;
    border-radius: 1.2rem;
    background: ${theme.colors.mintSoft};
    font-size: 1.4rem;
    color: ${theme.colors.navy};
  `}
`;

export const MoreButton = styled.button`
  ${({ theme }) => css`
    margin-top: 1rem;
    min-height: 4rem;
    padding: 0 1.6rem;
    border-radius: 999px;
    border: 0.15rem solid ${theme.colors.border};
    background: ${theme.colors.surface};
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.heading};
    font-size: 1.35rem;
    font-weight: ${theme.font.weight.semibold};
    cursor: pointer;

    &:hover:not(:disabled),
    &:focus-visible:not(:disabled) {
      border-color: ${theme.colors.mintStrong};
      background: ${theme.colors.mintSoft};
    }

    &:disabled {
      opacity: 0.65;
      cursor: wait;
    }
  `}
`;
