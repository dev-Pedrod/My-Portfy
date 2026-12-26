import {
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  cloudinarySquareVariant,
  cloudinaryVariant,
  imageSquareSrcSet,
  imageSrcSet,
} from '../../../../shared/lib/image-variants';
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
  /** Selo renderizado dentro da moldura (#737), no canto da foto. */
  badge?: ReactNode;
};

/**
 * Carrossel da galeria da publicação (#560): uma foto por vez, com
 * bolinhas de posição, arrasto lateral e toque. Arrastar não abre
 * o post; tocar sem arrastar abre, como hoje. A moldura muda por
 * contexto: no FEED ela é o mesmo quadrado (1:1) do post de foto
 * única (decisão de 2026-12-25) e cada foto preenche a moldura
 * (cover, recorte no centro); no DETALHE segue a #709 — a moldura
 * assume o formato da **primeira foto** da galeria e as demais
 * aparecem inteiras dentro dela (contain), sem corte e sem salto
 * de altura ao passar. O recorte salvo (foco/escala) não se aplica
 * à exibição de posts. As setas laterais saíram em 2026-12-24
 * (efeito neon rejeitado): navegação é por arrasto e pelas
 * bolinhas, no padrão dos apps de foto.
 */
export const PostCarousel = ({
  post,
  images,
  isDetail,
  onOpen,
  badge,
}: PostCarouselProps) => {
  const [index, setIndex] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  // Formato da moldura no DETALHE = formato da primeira foto
  // (#709), medido quando ela carrega; antes disso a moldura usa
  // 4/3 provisório. No FEED a moldura é sempre o quadrado 1:1 e a
  // medida nem é usada.
  const [frameRatio, setFrameRatio] = useState<number | null>(null);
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
      // O deslocamento final sai do próprio evento: o estado
      // dragOffset pode ainda refletir o penúltimo pointermove
      // (renderização assíncrona) e um arrasto rápido terminaria
      // sem cruzar o limiar mesmo com o gesto completo.
      const finalOffset = resistedOffset(event.clientX - gesture.startX);
      if (finalOffset <= -width / 2 && current < count - 1) {
        goTo(current + 1);
      } else if (finalOffset >= width / 2 && current > 0) {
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
    <Styled.Cover
      $detail={isDetail}
      $gallery
      style={{ aspectRatio: isDetail ? (frameRatio ?? 4 / 3) : 1 }}
    >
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
            const quality = isDetail ? 'best' : 'good';
            const widths = isDetail
              ? [800, 1200, 1600, 2048, 3200]
              : [480, 800, 1080];
            const src = isDetail
              ? cloudinaryVariant(image.url, 2048, quality)
              : cloudinarySquareVariant(image.url, 1080, quality);
            const srcSet = isDetail
              ? imageSrcSet(image.url, widths, quality)
              : imageSquareSrcSet(image.url, widths, quality);
            return (
              <Carousel.Slide key={image.publicId}>
                <Carousel.SlideImageCover
                  $detail={isDetail}
                  src={src}
                  srcSet={srcSet}
                  sizes={
                    isDetail
                      ? '(max-width: 820px) 100vw, 900px'
                      : '(max-width: 820px) 100vw, 640px'
                  }
                  loading={isDetail ? 'eager' : 'lazy'}
                  decoding="async"
                  alt=""
                  draggable={false}
                  onLoad={
                    isDetail && image === images[0]
                      ? (event) => {
                          const img = event.currentTarget;
                          if (img.naturalWidth > 0) {
                            setFrameRatio(img.naturalWidth / img.naturalHeight);
                          }
                        }
                      : undefined
                  }
                />
              </Carousel.Slide>
            );
          })}
        </Carousel.Track>
      </Carousel.Viewport>
      {count > 1 && (
        <Carousel.Dots>
          {images.map((image, i) => (
            <Carousel.Dot
              key={image.publicId ?? i}
              type="button"
              aria-label={`Foto ${i + 1}`}
              aria-current={i === current ? 'true' : undefined}
              $active={i === current}
              onClick={() => goTo(i)}
              onPointerDown={(event) => event.stopPropagation()}
            >
              <span aria-hidden="true" />
            </Carousel.Dot>
          ))}
        </Carousel.Dots>
      )}
      {count > 1 && (
        <Carousel.PositionBadge aria-hidden="true">
          {current + 1}/{count}
        </Carousel.PositionBadge>
      )}
      {badge}
    </Styled.Cover>
  );
};
