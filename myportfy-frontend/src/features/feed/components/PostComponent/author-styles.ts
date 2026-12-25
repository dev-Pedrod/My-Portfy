import styled, { css } from 'styled-components';

export const AuthorRow = styled.div`
  display: flex;
  align-items: center;
  gap: 1rem;
  min-width: 0;
  padding: 0 2rem;

  /* Respiro interno do post no mobile (#673). */
  @media (max-width: 820px) {
    padding: 0 1.6rem;
  }
`;

export const AuthorImage = styled.img`
  ${({ theme }) => css`
    width: 4.2rem;
    height: 4.2rem;
    border-radius: 50%;
    object-fit: cover;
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
