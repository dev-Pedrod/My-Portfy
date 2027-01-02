import { SuggestionList, type SuggestedAuthor } from './SuggestionList';
import * as Styled from './styles';

/** Feed Seguindo vazio: explica e sugere criadores para seguir. */
export const EmptyFollowing = ({
  suggestedAuthors,
}: {
  suggestedAuthors: SuggestedAuthor[];
}) => (
  <Styled.EmptyFollowing>
    <h2>Seu feed Seguindo está vazio</h2>
    <p>
      Siga criadores para ver as publicações deles aqui, junto com as suas.
      Comece por estas sugestões:
    </p>
    {suggestedAuthors.length > 0 ? (
      <SuggestionList authors={suggestedAuthors} />
    ) : (
      <p>Explore o feed Geral para conhecer criadores.</p>
    )}
  </Styled.EmptyFollowing>
);
