import styled, { css } from 'styled-components';

import { secondaryButtonStyles } from '../styles/button-styles';

export const Box = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 3.2rem 1.6rem;
`;

export const Illustration = styled.img`
  width: min(20rem, 64%);
  height: auto;
  margin-bottom: 1.6rem;
`;

export const Message = styled.p`
  ${({ theme }) => css`
    margin: 0 0 1.6rem;
    color: ${theme.colors.textMuted};
    font-size: 1.5rem;
  `}
`;

export const RetryButton = styled.button`
  ${secondaryButtonStyles('medium')}
`;
