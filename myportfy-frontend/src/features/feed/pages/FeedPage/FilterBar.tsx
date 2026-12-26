import { useState } from 'react';
import { FiCheck, FiChevronDown } from 'react-icons/fi';

import { useCloseOnOutside } from '../../../../shared/ui/useCloseOnOutside';
import type { FeedScope, FeedSort } from '../../hooks/useFeed';
import * as Styled from './styles';

type FilterBarProps = {
  scope: FeedScope;
  sort: FeedSort;
  onSelectScope: (next: FeedScope) => void;
  onSelectSort: (next: FeedSort) => void;
};

const SORT_OPTIONS: { value: FeedSort; label: string }[] = [
  { value: 'recent', label: 'Mais recentes' },
  { value: 'relevant', label: 'Relevância' },
];

/**
 * Abas do feed: escopo (Geral/Seguindo) à esquerda, ordenação à
 * direita. No desktop a ordenação é aba de texto; no celular vira
 * um seletor compacto com menu (#557) — as duas apresentações
 * convivem no DOM e o CSS mostra a da largura atual, como a marca
 * da navbar.
 */
export const FilterBar = ({
  scope,
  sort,
  onSelectScope,
  onSelectSort,
}: FilterBarProps) => {
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const sortSelectRef = useCloseOnOutside<HTMLDivElement>(sortMenuOpen, () =>
    setSortMenuOpen(false),
  );
  const activeSortLabel = SORT_OPTIONS.find(
    (option) => option.value === sort,
  )?.label;

  const handleSelectSort = (next: FeedSort) => {
    setSortMenuOpen(false);
    onSelectSort(next);
  };

  return (
    <Styled.FilterBar>
      <Styled.ScopeSwitch role="group" aria-label="Escopo do feed">
        <Styled.ScopeOption
          type="button"
          $active={scope === 'general'}
          aria-pressed={scope === 'general'}
          onClick={() => onSelectScope('general')}
        >
          Geral
        </Styled.ScopeOption>
        <Styled.ScopeOption
          type="button"
          $active={scope === 'following'}
          aria-pressed={scope === 'following'}
          onClick={() => onSelectScope('following')}
        >
          Seguindo
        </Styled.ScopeOption>
      </Styled.ScopeSwitch>
      <Styled.SortTabs role="group" aria-label="Ordenação do feed">
        {SORT_OPTIONS.map((option) => (
          <Styled.ScopeOption
            key={option.value}
            type="button"
            $active={sort === option.value}
            aria-pressed={sort === option.value}
            onClick={() => onSelectSort(option.value)}
          >
            {option.label}
          </Styled.ScopeOption>
        ))}
      </Styled.SortTabs>
      <Styled.SortSelect ref={sortSelectRef}>
        <Styled.SortSelectButton
          type="button"
          aria-label={`Ordenação: ${activeSortLabel}`}
          aria-haspopup="menu"
          aria-expanded={sortMenuOpen}
          onClick={() => setSortMenuOpen((value) => !value)}
        >
          {activeSortLabel}
          <FiChevronDown aria-hidden="true" />
        </Styled.SortSelectButton>
        {sortMenuOpen && (
          <Styled.SortMenu role="menu" aria-label="Ordenação do feed">
            {SORT_OPTIONS.map((option) => (
              <Styled.SortMenuItem
                key={option.value}
                type="button"
                role="menuitemradio"
                aria-checked={sort === option.value}
                $active={sort === option.value}
                onClick={() => handleSelectSort(option.value)}
              >
                {option.label}
                {sort === option.value && <FiCheck aria-hidden="true" />}
              </Styled.SortMenuItem>
            ))}
          </Styled.SortMenu>
        )}
      </Styled.SortSelect>
    </Styled.FilterBar>
  );
};
