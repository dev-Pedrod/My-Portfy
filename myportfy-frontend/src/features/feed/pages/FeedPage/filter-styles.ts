import styled, { css } from 'styled-components';

import { chipButtonStyles } from '../../../../shared/ui/styles/button-styles';

export const FilterBar = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.8rem 2.4rem;
    margin: 0;
    padding: 0 2rem;
    border-bottom: 0.1rem solid ${theme.colors.border};
  `}
`;

export const ScopeSwitch = styled.div`
  display: inline-flex;
  gap: 1.6rem;
  margin: 0;
`;

export const ScopeOption = styled.button<{ $active?: boolean }>`
  ${({ theme, $active }) => css`
    min-height: 4.4rem;
    padding: 0.4rem 0.2rem;
    border: none;
    border-bottom: 0.25rem solid
      ${$active ? theme.colors.mintStrong : 'transparent'};
    background: none;
    color: ${$active ? theme.colors.navy : theme.colors.textMuted};
    font-family: ${theme.font.family.heading};
    font-size: 1.45rem;
    font-weight: ${$active ? 800 : 600};
    cursor: pointer;

    &:hover:not(:disabled) {
      color: ${theme.colors.navy};
    }

    &:focus-visible:not(:disabled) {
      outline: 0.2rem solid ${theme.colors.mintDark};
      outline-offset: 0.2rem;
    }
  `}
`;

export {
  SuggestionList,
  SuggestionItem,
  CategoryList,
  EmptyFollowing,
} from './suggestion-styles';
