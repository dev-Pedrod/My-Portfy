import {
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';

import {
  cloudinaryVariant,
  imageSrcSet,
} from '../../../../shared/lib/image-variants';
import { cardCropStyle, hasCardCrop } from '../../../portfolio/card-crop';
import type { Post as PostType, PostImage } from '../../types/post';
import * as Styled from './styles';
import * as Carousel from './carousel-styles';

/** Movimento mínimo (px) para o toque/clique virar arrasto. */
const DRAG_SLOP_PX = 6;
/** Nas pontas, o arrasto rende só esta fração do gesto (resistência). */
const EDGE_RESISTANCE = 0.35;

type PostCarouselProps = {
  post: PostType;
  images: PostImage[];
  isDetail: boolean;
  onOpen: () => void;
};

/**
 * Carrossel da galeria da publicação (#560): uma foto por vez, no
 * mesmo tamanho da capa de hoje, com setinhas, arrasto lateral e
 * selo de posição. Arrastar não abre o post; tocar sem arrastar
 * abre, como hoje. Cada foto exibe o recorte salvo dela (#522); no
 * detalhe, foto sem ajuste aparece inteira, como a visualização
 * atual, e foto com ajuste aparece enquadrada no recorte.
 */
export const PostCarousel = ({
  post,
  images,
  isDetail,
  onOpen,
}: PostCarouselProps) => {
  const [index, setIndex] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const gestureRef = useRef<{
    pointerId: number;
    startX: number;
    dragged: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

  const count = images.length;
  const current = Math.min(index, count - 1);
  const canOpen = !isDetail && post.publicId !== undefined;

  const goTo = (next: number) => {
    setIndex(Math.min(count - 1, Math.max(0, next)));
  };

  const resistedOffset = (offsetX: number) => {
    const atStart = current === 0 && offsetX > 0;
    const atEnd = current === count - 1 && offsetX < 0;
    return atStart || atEnd ? offsetX * EDGE_RESISTANCE : offsetX;
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ponteiro sem captura disponível: o gesto segue pelos eventos.
    }
    gestureRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      dragged: false,
    };
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const offsetX = event.clientX - gesture.startX;
    if (!gesture.dragged && Math.abs(offsetX) <= DRAG_SLOP_PX) return;
    gesture.dragged = true;
    setIsDragging(true);
    setDragOffset(resistedOffset(offsetX));
  };

  const endGesture = (event: ReactPointerEvent<HTMLDivElement>) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    gestureRef.current = null;
    if (gesture.dragged) {
      suppressClickRef.current = true;
      const width = viewportRef.current?.clientWidth ?? 0;
      if (dragOffset <= -width / 2 && current < count - 1) {
        goTo(current + 1);
      } else if (dragOffset >= width / 2 && current > 0) {
        goTo(current - 1);
      }
    }
    setDragOffset(0);
    setIsDragging(false);
  };

  const handleClick = () => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    if (canOpen) onOpen();
  };

  const handleClickCapture = (event: ReactMouseEvent) => {
    // O clique que encerra um arrasto não pode vazar para a capa.
    if (isDragging) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (!canOpen) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onOpen();
    }
  };

  return (
    <Styled.Cover $detail={isDetail} $gallery>
      <Carousel.Viewport
        ref={viewportRef}
        $clickable={canOpen}
        role={canOpen ? 'button' : undefined}
        tabIndex={canOpen ? 0 : undefined}
        aria-label={
          canOpen ? `Abrir publicação ${post.title ?? ''}`.trim() : undefined
        }
        onClick={handleClick}
        onClickCapture={handleClickCapture}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endGesture}
        onPointerCancel={endGesture}
      >
        <Carousel.Track
          $dragging={isDragging}
          style={{
            transform: `translateX(calc(${-current * 100}% + ${dragOffset}px))`,
          }}
        >
          {images.map((image) => {
            const cropped = hasCardCrop(image);
            const framed = !isDetail || cropped;
            const quality = isDetail ? 'best' : 'good';
            const widths = isDetail
              ? [800, 1200, 1600, 2048, 3200]
              : [480, 800, 1200];
            const src = cloudinaryVariant(
              image.url,
              isDetail ? 2048 : 1200,
              quality,
            );
            const shared = {
              src,
              srcSet: imageSrcSet(image.url, widths, quality),
              sizes: isDetail
                ? '(max-width: 768px) 95vw, 900px'
                : '(max-width: 768px) 95vw, 640px',
              loading: (isDetail ? 'eager' : 'lazy') as 'eager' | 'lazy',
              decoding: 'async' as const,
              alt: '',
              draggable: false,
            };
            return (
              <Carousel.Slide key={image.publicId}>
                {framed ? (
                  <Carousel.SlideImageCover
                    {...shared}
                    style={cardCropStyle(image)}
                  />
                ) : (
                  <Carousel.SlideImageContain {...shared} />
                )}
              </Carousel.Slide>
            );
          })}
        </Carousel.Track>
      </Carousel.Viewport>
      {current > 0 && (
        <Carousel.NavButton
          type="button"
          $side="left"
          aria-label="Foto anterior"
          onClick={() => goTo(current - 1)}
          onPointerDown={(event) => event.stopPropagation()}
        >
          <FiChevronLeft aria-hidden="true" />
        </Carousel.NavButton>
      )}
      {current < count - 1 && (
        <Carousel.NavButton
          type="button"
          $side="right"
          aria-label="Próxima foto"
          onClick={() => goTo(current + 1)}
          onPointerDown={(event) => event.stopPropagation()}
        >
          <FiChevronRight aria-hidden="true" />
        </Carousel.NavButton>
      )}
      <Carousel.PositionBadge aria-hidden="true">
        {current + 1}/{count}
      </Carousel.PositionBadge>
    </Styled.Cover>
  );
};
