import styled, { css } from 'styled-components';

import { chipButtonStyles } from '../../../../shared/ui/styles/button-styles';

export const SuggestionList = styled.ul`
  display: grid;
  gap: 1.2rem;
  list-style: none;
`;

export const SuggestionItem = styled.li`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: 1rem;
    min-width: 0;

    img {
      width: 4.4rem;
      height: 4.4rem;
      border-radius: 50%;
      object-fit: cover;
      flex-shrink: 0;
      background: ${theme.colors.mintSoft};
    }

    .who {
      min-width: 0;
      flex: 1;
    }

    .name {
      display: block;
      font-size: 1.45rem;
      font-weight: 700;
      color: ${theme.colors.navy};
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .username {
      display: block;
      font-size: 1.3rem;
      color: ${theme.colors.textMuted};
    }

    .name a,
    .username a {
      color: inherit;
      text-decoration: none;

      &:hover {
        text-decoration: underline;
      }
    }
  `}
`;

export const CategoryList = styled.ul`
  display: grid;
  gap: 0.4rem;
  list-style: none;
  margin-bottom: 2.4rem;

  button {
    display: flex;
    justify-content: space-between;
    width: 100%;
    min-height: 4rem;
    padding: 0.8rem 1.2rem;
    border: none;
    border-radius: 1rem;
    background: none;
    font-size: 1.45rem;
    font-weight: 600;
    color: inherit;
    cursor: pointer;
    text-align: left;

    &:hover {
      background: ${({ theme }) => theme.colors.mintWash};
    }
  }
`;

/** Filtros do feed: uma linha discreta, minimalista. */
export const EmptyFollowing = styled.div`
  ${({ theme }) => css`
    margin-top: 2.4rem;
    padding: 2.4rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 2rem;
    background: ${theme.colors.surface};
    text-align: center;

    h2 {
      margin: 0 0 0.8rem;
      font-family: ${theme.font.family.heading};
      font-size: 1.9rem;
      color: ${theme.colors.navy};
    }

    p {
      margin: 0 0 1.6rem;
      color: ${theme.colors.textMuted};
      font-size: 1.5rem;
    }
  `}
`;
