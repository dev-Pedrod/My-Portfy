import { useState } from 'react';
import {
  ReactionButton,
  ReactionSummaryIcons,
  ReactorsSheet,
  type ReactionSummaryGroup,
} from '../../../engagement';
import * as Styled from './styles';

type PostReactionsProps = {
  postId?: string;
  myReaction: string | null;
  reactionCount: number;
  reactionSummary: ReactionSummaryGroup[];
  onToggleReaction: (emoji: string) => void;
};

/**
 * Botão de reação e contador do post. O contador mostra a pilha dos
 * 3 grupos mais reagidos + o total e abre a folha de "quem reagiu"
 * com chips por grupo (#854).
 */
export const PostReactions = ({
  postId,
  myReaction,
  reactionCount,
  reactionSummary,
  onToggleReaction,
}: PostReactionsProps) => {
  const [showReactors, setShowReactors] = useState(false);
  return (
    <Styled.ReactionWrap>
      <ReactionButton
        myReaction={myReaction}
        reactionCount={reactionCount}
        ariaLabel="Reagir à publicação"
        onToggle={onToggleReaction}
      />
      {reactionCount > 0 && (
        <Styled.CountButton
          type="button"
          aria-label={`Ver quem reagiu, ${reactionCount} reações`}
          title="Ver quem reagiu"
          aria-expanded={showReactors}
          onClick={() => setShowReactors(true)}
        >
          <ReactionSummaryIcons groups={reactionSummary} /> {reactionCount}
        </Styled.CountButton>
      )}
      {showReactors && postId !== undefined && (
        <ReactorsSheet postId={postId} onClose={() => setShowReactors(false)} />
      )}
    </Styled.ReactionWrap>
  );
};
