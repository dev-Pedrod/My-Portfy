import styled, { css } from "styled-components";

export const Line = styled.hr`
  ${({ theme }) => css`
    margin: 2rem 0;
    width: 100%;
    height: .1rem;
    border: none;
    background-color: ${theme.colors.Gray};
  `}
`;

export const FeedMessage = styled.p`
  ${({ theme }) => css`
    margin: 2rem 0;
    padding: 2rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: ${theme.radii.medium};
    background: ${theme.colors.surface};
    color: ${theme.colors.textMuted};
    font-size: ${theme.font.sizes.xsmall};
    text-align: center;
  `}
`;
