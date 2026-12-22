import styled, { css } from 'styled-components';

export const Container = styled.p`
  ${({ theme }) => css`
    font-size: ${theme.font.sizes.small};
    font-weight: ${theme.font.weight.medium};
    color: ${theme.colors.text};
    line-height: 1.6;
  `}
`;
