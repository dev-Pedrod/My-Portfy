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

/* Só os ícones, numa linha (#1051). */
export const ProviderList = styled.div`
  display: flex;
  gap: 0.8rem;
`;

export const ProviderButton = styled.a`
  ${({ theme }) => css`
    flex: 1 1 0;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 4.8rem;
    padding: 1.1rem 1.6rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 1.2rem;
    background: ${theme.colors.surface};
    color: ${theme.colors.navy};
    font-size: 2.2rem;
    text-decoration: none;

    &:hover {
      background: ${theme.colors.mintSoft};
    }
  `}
`;
