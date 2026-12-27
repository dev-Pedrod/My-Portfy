import { useState, type KeyboardEvent, type ReactNode } from 'react';

import {
  cloudinaryVariant,
  imageSrcSet,
} from '../../../../shared/lib/image-variants';
import type { Post as PostType } from '../../types/post';
import * as Styled from './styles';
import { PostCarousel } from './PostCarousel';
import { feedDesktopFrameRatio, feedImageFit } from './feed-image-fit';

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
  // Proporção da foto medida quando ela carrega (#857): a API não
  // expõe as dimensões, e é a proporção que decide o encaixe da
  // regra híbrida no feed. Por isso o feed pede a variante normal
  // (c_limit, até 1080) e não a derivada quadrada da #829: a
  // quadrada já chegaria cortada do provedor e a proporção medida
  // seria sempre 1:1. A medida é guardada com a URL para uma
  // foto nova (lista virtualizada reaproveitando o card) não
  // herdar o encaixe da anterior.
  const [measured, setMeasured] = useState<{
    url: string;
    ratio: number;
  } | null>(null);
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
  const imageURL = post.imageURL;
  const fit =
    measured?.url === imageURL ? feedImageFit(measured.ratio) : 'cover';
  // Desktop (#924): medida a foto inteira, a moldura abraça a
  // proporção dela (o estilo aplica só acima de 821px; no celular
  // a moldura segue o quadrado). Sem medida ou no ramo cover,
  // null — a moldura fica no quadrado de hoje.
  const frameRatio =
    measured?.url === imageURL ? feedDesktopFrameRatio(measured.ratio) : null;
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
        $fit={isDetail ? undefined : fit}
        $frameRatio={frameRatio ?? undefined}
        src={
          isDetail
            ? cloudinaryVariant(imageURL, 2048, 'best')
            : cloudinaryVariant(imageURL, 1080, 'good')
        }
        srcSet={
          isDetail
            ? imageSrcSet(imageURL, [800, 1200, 1600, 2048, 3200], 'best')
            : imageSrcSet(imageURL, [480, 800, 1080], 'good')
        }
        sizes={
          isDetail
            ? '(max-width: 820px) 100vw, 900px'
            : '(max-width: 820px) 100vw, 640px'
        }
        loading={isDetail ? 'eager' : 'lazy'}
        decoding="async"
        alt=""
        onLoad={
          isDetail
            ? undefined
            : (event) => {
                const img = event.currentTarget;
                if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                  setMeasured({
                    url: imageURL,
                    ratio: img.naturalWidth / img.naturalHeight,
                  });
                }
              }
        }
      />
      {badge}
    </Styled.Cover>
  );
};
