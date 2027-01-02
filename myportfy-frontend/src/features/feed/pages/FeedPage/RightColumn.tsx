import { SuggestionList, type SuggestedAuthor } from './SuggestionList';
import * as Styled from './styles';

type RightColumnProps = {
  topCategories: [string, number][];
  suggestedAuthors: SuggestedAuthor[];
  onSelectCategory: (name: string) => void;
};

/** Coluna direita: categorias em alta e criadores para conhecer. */
export const RightColumn = ({
  topCategories,
  suggestedAuthors,
  onSelectCategory,
}: RightColumnProps) => (
  <Styled.RightColumn aria-label="Sugestões da comunidade">
    {topCategories.length > 0 && (
      <>
        <h2>Categorias em alta</h2>
        <Styled.CategoryList>
          {topCategories.map(([name, count]) => (
            <li key={name}>
              <button
                type="button"
                aria-label={`Filtrar por categoria ${name}`}
                onClick={() => onSelectCategory(name)}
              >
                <span>{name}</span>
                <span>{count}</span>
              </button>
            </li>
          ))}
        </Styled.CategoryList>
      </>
    )}
    <h2>Criadores para conhecer</h2>
    {suggestedAuthors.length > 0 ? (
      <SuggestionList authors={suggestedAuthors} />
    ) : (
      <p>Publique e interaja para conhecer outros criadores.</p>
    )}
  </Styled.RightColumn>
);
