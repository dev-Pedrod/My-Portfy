import styled, { css } from 'styled-components';

export const Divider = styled.p`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: 1.2rem;
    margin: 2.4rem 0 1.6rem;
    color: ${theme.colors.textMuted};
    font-size: 1.35rem;

    &::before,
    &::after {
      content: '';
      flex: 1;
      border-top: 0.1rem solid ${theme.colors.border};
    }
  `}
`;

export const ProviderList = styled.div`
  display: grid;
  gap: 0.8rem;
`;

export const ProviderButton = styled.a`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 1rem;
    padding: 1.1rem 1.6rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 1.2rem;
    background: ${theme.colors.surface};
    color: ${theme.colors.navy};
    font-size: 1.5rem;
    font-weight: ${theme.font.weight.semibold};
    text-decoration: none;

    &:hover {
      background: ${theme.colors.mintSoft};
    }
  `}
`;
