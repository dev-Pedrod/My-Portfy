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

    /* No celular os filtros cabem numa linha só (#557): sem quebra,
       respiro menor e o seletor compacto de ordenação à direita.
       Na faixa do feed full-bleed (#673) o respiro é 1.6rem até
       820px, como o resto da coluna. */
    @media (max-width: 820px) {
      flex-wrap: nowrap;
      gap: 0.8rem 1.2rem;
      padding: 0 1.6rem;
    }
  `}
`;

export const ScopeSwitch = styled.div`
  display: inline-flex;
  gap: 1.6rem;
  margin: 0;
`;

/* Abas de ordenação do desktop; no celular quem aparece é o
   seletor compacto (SortSelect), no padrão da marca da navbar. */
export const SortTabs = styled(ScopeSwitch)`
  ${({ theme }) => css`
    @media ${theme.media.lteMedium} {
      display: none;
    }
  `}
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

    /* Linha compacta no celular (#557): mesma altura do seletor
       de ordenação, fonte menor. */
    @media ${theme.media.lteMedium} {
      min-height: 3.6rem;
      font-size: 1.3rem;
    }
  `}
`;

/* Seletor compacto de ordenação, só no celular (#557): mostra a
   ordenação atual com setinha e abre o menu das duas opções.
   No desktop fica escondido — lá valem as abas (SortTabs). */
export const SortSelect = styled.div`
  ${({ theme }) => css`
    display: none;

    @media ${theme.media.lteMedium} {
      position: relative;
      display: block;
    }
  `}
`;

export const SortSelectButton = styled.button`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    min-height: 3.6rem;
    padding: 0.4rem 0.2rem;
    border: none;
    border-bottom: 0.25rem solid ${theme.colors.mintStrong};
    background: none;
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.heading};
    font-size: 1.3rem;
    font-weight: ${theme.font.weight.bold};
    white-space: nowrap;
    cursor: pointer;

    svg {
      font-size: 1.5rem;
      transition: transform 0.15s ease;
    }

    &[aria-expanded='true'] svg {
      transform: rotate(180deg);
    }

    &:focus-visible {
      outline: 0.2rem solid ${theme.colors.mintDark};
      outline-offset: 0.2rem;
    }
  `}
`;

export const SortMenu = styled.div`
  ${({ theme }) => css`
    position: absolute;
    top: calc(100% + 0.4rem);
    right: 0;
    z-index: 80;
    min-width: 18rem;
    padding: 0.6rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 1.2rem;
    background: ${theme.colors.surface};
    box-shadow: 0 1.2rem 3.2rem rgba(16, 21, 34, 0.22);
  `}
`;

export const SortMenuItem = styled.button<{ $active?: boolean }>`
  ${({ theme, $active }) => css`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    width: 100%;
    min-height: 4rem;
    padding: 0.8rem 1.2rem;
    border: none;
    border-radius: 1rem;
    background: none;
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.body};
    font-size: 1.35rem;
    font-weight: ${
      $active ? theme.font.weight.semibold : theme.font.weight.normal
    };
    text-align: left;
    white-space: nowrap;
    cursor: pointer;

    svg {
      flex-shrink: 0;
      color: ${theme.colors.mintDark};
      font-size: 1.6rem;
    }

    &:hover,
    &:focus-visible {
      background: ${theme.colors.mintSoft};
    }

    &:focus-visible {
      outline: 0.3rem solid ${theme.colors.focusRing};
      outline-offset: -0.3rem;
    }
  `}
`;

export {
  SuggestionList,
  SuggestionItem,
  CategoryList,
  EmptyFollowing,
} from './suggestion-styles';
