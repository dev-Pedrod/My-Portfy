import type { KeyboardEvent, ReactNode } from 'react';

import {
  cloudinarySquareVariant,
  cloudinaryVariant,
  imageSquareSrcSet,
  imageSrcSet,
} from '../../../../shared/lib/image-variants';
import type { Post as PostType } from '../../types/post';
import * as Styled from './styles';
import { PostCarousel } from './PostCarousel';

type PostCoverProps = {
  post: PostType;
  isDetail: boolean;
  onOpen: () => void;
  /** Selo renderizado dentro da moldura (#737), no canto da foto. */
  badge?: ReactNode;
};

/** Imagem de capa do post; no card, clicar abre o detalhe. */
export const PostCover = ({
  post,
  isDetail,
  onOpen,
  badge,
}: PostCoverProps) => {
  const gallery = post.images ?? [];
  // Galeria com mais de uma foto vira carrossel (#560); foto única
  // segue exatamente a exibição de hoje.
  if (gallery.length > 1) {
    return (
      <PostCarousel
        post={post}
        images={gallery}
        isDetail={isDetail}
        onOpen={onOpen}
        badge={badge}
      />
    );
  }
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
          !post.imageURL
            ? post.imageURL
            : isDetail
              ? cloudinaryVariant(post.imageURL, 2048, 'best')
              : cloudinarySquareVariant(post.imageURL, 1080, 'good')
        }
        srcSet={
          isDetail
            ? imageSrcSet(post.imageURL, [800, 1200, 1600, 2048, 3200], 'best')
            : imageSquareSrcSet(post.imageURL, [480, 800, 1080], 'good')
        }
        sizes={
          isDetail
            ? '(max-width: 820px) 100vw, 900px'
            : '(max-width: 820px) 100vw, 640px'
        }
        loading={isDetail ? 'eager' : 'lazy'}
        decoding="async"
        alt=""
      />
      {badge}
    </Styled.Cover>
  );
};
