import { FollowButton } from '../../../social';
import { resolveAvatarUrl } from '../../../../shared/lib/avatar';
import { ProfileLink } from '../../../../shared/ui/ProfileLink';
import type { Post } from '../../types/post';
import * as Styled from './styles';

export type SuggestedAuthor = NonNullable<Post['author']>;

/** Lista de autores sugeridos com botão Seguir compacto. */
export const SuggestionList = ({ authors }: { authors: SuggestedAuthor[] }) => (
  <Styled.SuggestionList>
    {authors.map((author) => (
      <Styled.SuggestionItem key={author.username}>
        <ProfileLink
          username={author.username}
          ariaLabel={`Ver perfil de ${author.fullName}`}
        >
          <img src={resolveAvatarUrl(author)} alt="" />
        </ProfileLink>
        <span className="who">
          <span className="name">
            <ProfileLink username={author.username}>
              {author.fullName}
            </ProfileLink>
          </span>
          <span className="username">
            <ProfileLink username={author.username}>
              @{author.username}
            </ProfileLink>
          </span>
        </span>
        <FollowButton
          username={author.username}
          userPublicId={author.publicId}
          followedByMe={author.followedByMe}
          displayName={author.fullName}
          compact
        />
      </Styled.SuggestionItem>
    ))}
  </Styled.SuggestionList>
);
