import styled, { css } from 'styled-components';

export const Notice = styled.div`
  ${({ theme }) => css`
    margin-top: 2.4rem;
    padding: 2.4rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 2rem;
    background: ${theme.colors.surface};
    text-align: center;
  `}
`;

export const Text = styled.p`
  ${({ theme }) => css`
    color: ${theme.colors.textMuted};
    font-size: 1.55rem;
  `}
`;

export const Success = styled.p`
  ${({ theme }) => css`
    margin-top: 1.2rem;
    color: ${theme.colors.navy};
    font-size: 1.45rem;
    font-weight: ${theme.font.weight.semibold};
  `}
`;

export const Error = styled.p`
  ${({ theme }) => css`
    margin-top: 1.2rem;
    color: ${theme.colors.crimson};
    font-size: 1.45rem;
  `}
`;

export const ResendButton = styled.button`
  ${({ theme }) => css`
    margin-top: 1.6rem;
    padding: 1rem 2rem;
    border: none;
    border-radius: ${theme.radii.pill};
    background: ${theme.colors.mintStrong};
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.heading};
    font-size: 1.45rem;
    font-weight: ${theme.font.weight.semibold};
    cursor: pointer;

    &:disabled {
      opacity: 0.6;
      cursor: default;
    }
  `}
`;
