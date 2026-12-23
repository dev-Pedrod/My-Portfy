import type { RefObject } from 'react';
import {
  ReactionButton,
  ReactionIcon,
  ReactionTypeIcons,
  type ReactionType,
} from '../../../engagement';
import { ProfileLink } from '../../../../shared/ui/ProfileLink';
import * as Styled from './styles';

type Reactor = {
  user?: { id?: number; username?: string; fullName?: string } | null;
  type: ReactionType;
};

type PostReactionsProps = {
  myReaction: ReactionType | null;
  reactionCount: number;
  reactionTypes: ReactionType[];
  reacting: boolean;
  onToggleReaction: (type: ReactionType) => void;
  showReactors: boolean;
  reactors: Reactor[];
  onToggleReactors: () => void;
  /** Contêiner do gatilho + popup, para fechar ao clicar fora (#574). */
  wrapRef?: RefObject<HTMLDivElement | null>;
  /** Há mais uma página de quem reagiu para carregar (#575). */
  hasMoreReactors?: boolean;
  onLoadMoreReactors?: () => void;
  loadingMoreReactors?: boolean;
};

/** Botão de reação, contador com tipos e lista de quem reagiu. */
export const PostReactions = ({
  myReaction,
  reactionCount,
  reactionTypes,
  reacting,
  onToggleReaction,
  showReactors,
  reactors,
  onToggleReactors,
  wrapRef,
  hasMoreReactors,
  onLoadMoreReactors,
  loadingMoreReactors,
}: PostReactionsProps) => (
  <Styled.ReactionWrap ref={wrapRef}>
    <ReactionButton
      myReaction={myReaction}
      reactionCount={reactionCount}
      ariaLabel="Reagir à publicação"
      disabled={reacting}
      onToggle={(type) => onToggleReaction(type)}
    />
    {reactionCount > 0 && (
      <Styled.CountButton
        type="button"
        aria-label={`Ver quem reagiu, ${reactionCount} reações`}
        aria-expanded={showReactors}
        onClick={onToggleReactors}
      >
        <ReactionTypeIcons types={reactionTypes} /> {reactionCount}
      </Styled.CountButton>
    )}
    {showReactors && (
      <Styled.ReactorsList aria-label="Quem reagiu">
        {reactors.length === 0 ? (
          <Styled.ReactorItem>Carregando...</Styled.ReactorItem>
        ) : (
          reactors.map((reactor, index) => (
            <Styled.ReactorItem
              key={`${reactor.user?.id ?? index}-${reactor.type}`}
            >
              <ReactionIcon type={reactor.type} size={14} />{' '}
              <ProfileLink username={reactor.user?.username}>
                {reactor.user?.fullName} (@{reactor.user?.username})
              </ProfileLink>
            </Styled.ReactorItem>
          ))
        )}
        {hasMoreReactors && (
          <Styled.ReactorItem>
            <button
              type="button"
              onClick={onLoadMoreReactors}
              disabled={loadingMoreReactors}
            >
              {loadingMoreReactors ? 'Carregando...' : 'Ver mais'}
            </button>
          </Styled.ReactorItem>
        )}
      </Styled.ReactorsList>
    )}
  </Styled.ReactionWrap>
);
