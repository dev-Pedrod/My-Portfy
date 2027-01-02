import { FollowButton } from '../../../social';
import { useAvatarResolver } from '../../../../shared/ui/useAvatarResolver';
import { ProfileLink } from '../../../../shared/ui/ProfileLink';
import type { Post } from '../../types/post';
import * as Styled from './styles';

export type SuggestedAuthor = NonNullable<Post['author']>;

/** Lista de autores sugeridos com botão Seguir compacto. */
export const SuggestionList = ({ authors }: { authors: SuggestedAuthor[] }) => {
  const avatarUrl = useAvatarResolver();
  return (
    <Styled.SuggestionList>
      {authors.map((author) => (
        <Styled.SuggestionItem key={author.username}>
          <ProfileLink
            username={author.username}
            ariaLabel={`Ver perfil de ${author.fullName}`}
          >
            <img src={avatarUrl(author)} alt="" />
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
};
