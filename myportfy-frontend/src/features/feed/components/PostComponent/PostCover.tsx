import {
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type SyntheticEvent,
} from 'react';

import {
  cloudinaryVariant,
  imageSrcSet,
} from '../../../../shared/lib/image-variants';
import type { Post as PostType } from '../../types/post';
import * as Styled from './styles';
import * as Carousel from './carousel-styles';
import { PostCarousel } from './PostCarousel';
import { feedFrameRatio, feedImageFit } from './feed-image-fit';
import {
  detailCropAspect,
  detailCropFrameStyle,
  detailCropImageStyle,
  detailCropOf,
  detailPhotoStyle,
  feedFrameStyle,
  hasFeedFrame,
  resolveFeedFrame,
} from './feed-image-frame';

type PostCoverProps = {
  post: PostType;
  isDetail: boolean;
  isEmbedded?: boolean;
  onOpen: () => void;
  /** Selo renderizado dentro da moldura (#737), no canto da foto. */
  badge?: ReactNode;
  /**
   * Palco do post aberto no PC (#1109): a foto entra inteira na
   * StageHug, com o selo no canto dela. Só o detalhe em duas
   * colunas usa.
   */
  stage?: boolean;
};

/** Imagem de capa do post; no card, clicar abre o detalhe. */
export const PostCover = ({
  post,
  isDetail,
  isEmbedded,
  onOpen,
  badge,
  stage,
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
        isEmbedded={isEmbedded}
        onOpen={onOpen}
        badge={badge}
        stage={stage}
      />
    );
  }
  if (!post.imageURL) return null;
  const imageURL = post.imageURL;
  const image = gallery[0];
  // Ajustes da foto (#1014): o enquadramento do feed e o corte do
  // post aberto vêm da linha da galeria. Sem ajuste salvo, NADA
  // muda — valem a regra híbrida da #857 e a foto inteira da #709.
  const feedFrame = resolveFeedFrame(image);
  const feedAdjusted = !isDetail && hasFeedFrame(feedFrame);
  const detailCrop = isDetail ? detailCropOf(image) : null;
  const measuredRatio = measured?.url === imageURL ? measured.ratio : null;
  const fit = feedAdjusted
    ? 'cover'
    : measuredRatio !== null
      ? feedImageFit(measuredRatio)
      : 'cover';
  // Medida a foto inteira, a moldura abraça o tamanho exato dela
  // em TODAS as telas (#1040, generalizando a #924, que era só
  // desktop): o quadrado é só o máximo. Sem medida ou no ramo
  // cover, null — a moldura fica no quadrado de hoje. Com ajuste
  // de feed (#1014) o abraço não se aplica: a moldura é o
  // quadrado onde o autor enquadrou a foto. No detalhe nada
  // muda: frameRatio nem é calculado.
  const frameRatio =
    !isDetail && !feedAdjusted && measuredRatio !== null
      ? feedFrameRatio(measuredRatio)
      : null;
  const handleLoad = (event: SyntheticEvent<HTMLImageElement>) => {
    const img = event.currentTarget;
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      setMeasured({
        url: imageURL,
        ratio: img.naturalWidth / img.naturalHeight,
      });
    }
  };
  const src = isDetail
    ? cloudinaryVariant(imageURL, 2048, 'best')
    : cloudinaryVariant(imageURL, 1080, 'good');
  const srcSet = isDetail
    ? imageSrcSet(imageURL, [800, 1200, 1600, 2048, 3200], 'best')
    : imageSrcSet(imageURL, [480, 800, 1080], 'good');
  const sizes = isDetail
    ? '(max-width: 820px) 100vw, 900px'
    : '(max-width: 820px) 100vw, 640px';
  if (stage) {
    // Palco (#1109): a foto entra na StageHug e o selo de
    // visualizações fica no canto dela. Com corte salvo (#1014),
    // a moldura assume a proporção do retângulo e só o corte
    // aparece, como no detalhe de uma coluna — antes o palco
    // ignorava o corte e mostrava a foto inteira (#1020). Sem a
    // medida da foto, vale a foto inteira até o carregamento
    // medir, como no ramo clássico.
    const stageCrop = detailCrop && measuredRatio !== null ? detailCrop : null;
    return (
      <Styled.StageCover>
        <Carousel.StageHug
          style={
            {
              '--stage-ratio': stageCrop
                ? detailCropAspect(stageCrop, measuredRatio as number)
                : (measuredRatio ?? 4 / 3),
            } as CSSProperties
          }
        >
          {stageCrop ? (
            <Carousel.SlideCropFrame>
              <Carousel.SlideCropImage
                style={detailCropImageStyle(stageCrop)}
                src={src}
                srcSet={srcSet}
                sizes={sizes}
                loading="eager"
                decoding="async"
                alt=""
                onLoad={handleLoad}
              />
            </Carousel.SlideCropFrame>
          ) : (
            <Styled.StageImage
              src={src}
              srcSet={srcSet}
              sizes={sizes}
              loading="eager"
              decoding="async"
              alt=""
              onLoad={handleLoad}
            />
          )}
          {badge}
        </Carousel.StageHug>
      </Styled.StageCover>
    );
  }
  return (
    <Styled.Cover
      $detail={isDetail}
      $embedded={isEmbedded}
      $frameRatio={frameRatio ?? undefined}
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
      {detailCrop && measuredRatio !== null ? (
        // Post aberto com corte (#1014): a moldura assume a
        // proporção do retângulo e a foto entra ampliada e
        // deslocada — só o corte aparece. A proporção natural é a
        // medida do carregamento (a API não expõe dimensões); sem
        // ela, cai na foto inteira de hoje até medir.
        <Styled.DetailCropFrame
          style={detailCropFrameStyle(detailCrop, measuredRatio)}
        >
          <Styled.DetailCropImage
            style={detailCropImageStyle(detailCrop)}
            src={src}
            srcSet={srcSet}
            sizes={sizes}
            loading="eager"
            decoding="async"
            alt=""
            onLoad={handleLoad}
          />
        </Styled.DetailCropFrame>
      ) : (
        <Styled.PostImage
          $detail={isDetail}
          $embedded={isEmbedded}
          $fit={isDetail ? undefined : fit}
          $frameRatio={frameRatio ?? undefined}
          style={
            feedAdjusted
              ? feedFrameStyle(feedFrame)
              : isDetail && measuredRatio !== null
                ? // Medida a foto, a caixa abraça a proporção sob o
                  // teto e centra na moldura (#1149, detailPhotoStyle).
                  detailPhotoStyle(measuredRatio)
                : undefined
          }
          src={src}
          srcSet={srcSet}
          sizes={sizes}
          loading={isDetail ? 'eager' : 'lazy'}
          decoding="async"
          alt=""
          onLoad={handleLoad}
        />
      )}
      {badge}
    </Styled.Cover>
  );
};
