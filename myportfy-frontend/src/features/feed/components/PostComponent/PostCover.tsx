import type { KeyboardEvent } from 'react';

import {
  cloudinaryVariant,
  imageSrcSet,
} from '../../../../shared/lib/image-variants';
import type { Post as PostType } from '../../types/post';
import * as Styled from './styles';

type PostCoverProps = {
  post: PostType;
  isDetail: boolean;
  onOpen: () => void;
};

/** Imagem de capa do post; no card, clicar abre o detalhe. */
export const PostCover = ({ post, isDetail, onOpen }: PostCoverProps) => {
  if (!post.imageURL) return null;
  return (
    <Styled.Cover
      $detail={isDetail}
      {...(!isDetail && post.publicId !== undefined
        ? {
            role: 'button',
            tabIndex: 0,
            'aria-label': `Abrir publicação ${post.title ?? ''}`.trim(),
            onClick: onOpen,
            onKeyDown: (event: KeyboardEvent) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onOpen();
              }
            },
          }
        : {})}
    >
      <Styled.PostImage
        $detail={isDetail}
        src={
          post.imageURL
            ? cloudinaryVariant(
                post.imageURL,
                isDetail ? 2048 : 1200,
                isDetail ? 'best' : 'good',
              )
            : post.imageURL
        }
        srcSet={imageSrcSet(
          post.imageURL,
          isDetail ? [800, 1200, 1600, 2048, 3200] : [480, 800, 1200],
          isDetail ? 'best' : 'good',
        )}
        sizes={
          isDetail
            ? '(max-width: 768px) 95vw, 900px'
            : '(max-width: 768px) 95vw, 640px'
        }
        loading={isDetail ? 'eager' : 'lazy'}
        decoding="async"
        alt=""
      />
    </Styled.Cover>
  );
};
