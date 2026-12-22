import type { FeedScope, FeedSort } from '../../hooks/useFeed';
import * as Styled from './styles';

type FilterBarProps = {
  scope: FeedScope;
  sort: FeedSort;
  onSelectScope: (next: FeedScope) => void;
  onSelectSort: (next: FeedSort) => void;
};

/** Abas do feed: escopo (Geral/Seguindo) à esquerda, ordenação à direita. */
export const FilterBar = ({
  scope,
  sort,
  onSelectScope,
  onSelectSort,
}: FilterBarProps) => (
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
    <Styled.ScopeSwitch role="group" aria-label="Ordenação do feed">
      <Styled.ScopeOption
        type="button"
        $active={sort === 'recent'}
        aria-pressed={sort === 'recent'}
        onClick={() => onSelectSort('recent')}
      >
        Mais recentes
      </Styled.ScopeOption>
      <Styled.ScopeOption
        type="button"
        $active={sort === 'relevant'}
        aria-pressed={sort === 'relevant'}
        onClick={() => onSelectSort('relevant')}
      >
        Relevância
      </Styled.ScopeOption>
    </Styled.ScopeSwitch>
  </Styled.FilterBar>
);
