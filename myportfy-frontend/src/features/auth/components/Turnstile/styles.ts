import styled, { css } from 'styled-components';

export const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.8rem;
  margin: 0 0 1.6rem;
`;

export const LoadError = styled.p`
  ${({ theme }) => css`
    margin: 0;
    color: ${theme.colors.crimsonDark};
    font-size: 1.35rem;
    font-weight: ${theme.font.weight.semibold};
    text-align: center;
  `}
`;
