import styled, { css } from 'styled-components';
import { Link } from 'react-router-dom';

import {
  primaryButtonStyles,
  secondaryButtonStyles,
} from '../../../../../shared/ui/styles/button-styles';

/* ---------- Shell do editor ---------- */

export const EditorShell = styled.div`
  ${({ theme }) => css`
    min-height: 100vh;
    background: ${theme.colors.surfaceTint};
    color: ${theme.colors.navy};
  `}
`;

export const Toolbar = styled.header`
  ${({ theme }) => css`
    position: sticky;
    top: 0;
    z-index: 60;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 1.2rem 2rem;
    min-height: 6.4rem;
    padding: 0.8rem 2rem;

    @media ${theme.media.lteMedium} {
      gap: 0.8rem;
      padding: 0.8rem 1.2rem;
    }
    background: ${theme.colors.surface};
    border-bottom: 0.1rem solid ${theme.colors.border};
  `}
`;

export const ToolbarBrand = styled(Link)`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    gap: 1rem;
    color: ${theme.colors.navy};
    text-decoration: none;

    img {
      height: 3.2rem;
      width: auto;
      display: block;
    }

    @media ${theme.media.lteMedium} {
      img {
        height: 2.8rem;
      }
    }
  `}
`;

export const ToolbarDivider = styled.span`
  ${({ theme }) => css`
    width: 0.1rem;
    height: 3.2rem;
    background: ${theme.colors.border};
  `}
`;

export const PortfolioName = styled.span`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    gap: 0.8rem;
    font-family: ${theme.font.family.heading};
    font-size: 1.5rem;
    font-weight: ${theme.font.weight.semibold};

    @media ${theme.media.lteMedium} {
      display: none;
    }
  `}
`;

export const SavedStatus = styled.span`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    font-size: 1.35rem;
    color: ${theme.colors.textMuted};

    &::before {
      content: '';
      width: 0.9rem;
      height: 0.9rem;
      border-radius: 50%;
      background: ${theme.colors.mintStrong};
    }
  `}
`;

export const ToolbarActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.8rem;
  margin-left: auto;
  @media (max-width: 768px) {
    .toolbar-label {
      display: none;
    }
  }

  @media (max-width: 768px) {
    margin-left: 0;
    width: 100%;
    flex-wrap: nowrap;

    > button {
      flex: 1;
      min-width: 0;
      padding: 0 0.6rem;
      font-size: 1.3rem;
      white-space: nowrap;
    }
  }
`;

export const ToolbarButton = styled.button<{ $primary?: boolean }>`
  ${({ $primary }) =>
    $primary ? primaryButtonStyles('medium') : secondaryButtonStyles('medium')}

  ${({ theme, $primary }) => css`
    &:disabled {
      background: ${$primary ? theme.colors.mintSoft : theme.colors.surface};
      color: ${theme.colors.mintDark};
    }
  `}
`;
