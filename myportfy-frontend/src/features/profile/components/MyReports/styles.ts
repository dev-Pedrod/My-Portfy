import styled, { css } from 'styled-components';

export const ReportList = styled.ul`
  display: grid;
  gap: 1.2rem;
  margin-top: 0.8rem;
`;

export const ReportItem = styled.li`
  ${({ theme }) => css`
    display: grid;
    gap: 0.4rem;
    padding-bottom: 1.2rem;
    border-bottom: 0.1rem solid ${theme.colors.border};

    &:last-child {
      padding-bottom: 0;
      border-bottom: none;
    }
  `}
`;

export const ReportMeta = styled.p`
  ${({ theme }) => css`
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.heading};
    font-size: 1.4rem;
    font-weight: ${theme.font.weight.semibold};
  `}
`;

export const ReportSnapshot = styled.p`
  ${({ theme }) => css`
    color: ${theme.colors.textMuted};
    font-size: 1.4rem;
    overflow: hidden;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  `}
`;

export const ReportStatus = styled.p`
  ${({ theme }) => css`
    color: ${theme.colors.textMuted};
    font-size: 1.3rem;
  `}
`;

export const WithdrawButton = styled.button`
  ${({ theme }) => css`
    justify-self: start;
    padding: 0;
    border: none;
    background: none;
    color: ${theme.colors.textMuted};
    font-size: 1.35rem;
    font-weight: ${theme.font.weight.semibold};
    cursor: pointer;

    &:hover:not(:disabled) {
      color: ${theme.colors.crimson};
    }

    &:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
  `}
`;
