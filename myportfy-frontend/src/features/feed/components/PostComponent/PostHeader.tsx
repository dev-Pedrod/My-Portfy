import { ProfileLink } from '../../../../shared/ui/ProfileLink';
import { useAvatarResolver } from '../../../../shared/ui/useAvatarResolver';
import { timeDifference } from '../../../../shared/lib/time-difference';
import type { Post as PostType } from '../../types/post';
import * as Styled from './styles';

type PostHeaderProps = {
  post: PostType;
  isAuthor: boolean;
};

/** Cabeçalho do post: avatar, nome, @usuario e tempo. */
export const PostHeader = ({ post, isAuthor }: PostHeaderProps) => {
  const avatarUrl = useAvatarResolver();
  return (
    <Styled.AuthorRow>
      <ProfileLink
        username={post.author?.username}
        ariaLabel={
          post.author ? `Ver perfil de ${post.author.fullName}` : undefined
        }
      >
        <Styled.AuthorImage src={avatarUrl(post.author)} alt="" />
      </ProfileLink>
      <Styled.AuthorContentDiv>
        <Styled.AuthorName>
          <ProfileLink username={post.author?.username}>
            {post.author?.fullName}
          </ProfileLink>
          {isAuthor && ' • Você'}
        </Styled.AuthorName>
        <Styled.Texts $fontSmall>
          <ProfileLink username={post.author?.username}>
            @{post.author?.username}
          </ProfileLink>
          {post.createdAt ? ` • ${timeDifference(post.createdAt)}` : ''}
          {post.updatedAt && ' • Editado'}
        </Styled.Texts>
      </Styled.AuthorContentDiv>
    </Styled.AuthorRow>
  );
};
