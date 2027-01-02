import {
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type SyntheticEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';

import {
  cloudinaryVariant,
  imageSrcSet,
} from '../../../../shared/lib/image-variants';
import type { Post as PostType, PostImage } from '../../types/post';
import * as Styled from './styles';
import * as Carousel from './carousel-styles';
import {
  feedCarouselFrameRatio,
  feedDesktopFrameRatio,
  feedImageFit,
} from './feed-image-fit';
import {
  detailCropAspect,
  detailCropImageStyle,
  detailCropOf,
  feedFrameStyle,
  hasFeedFrame,
  resolveFeedFrame,
} from './feed-image-frame';

/** Movimento mínimo (px) para o toque/clique virar arrasto. */
const DRAG_SLOP_PX = 6;
/** Nas pontas, o arrasto rende só esta fração do gesto (resistência). */
const EDGE_RESISTANCE = 0.35;
/** Fração da largura que, ao soltar, já troca de foto (#845). */
const SWIPE_DISTANCE_RATIO = 0.25;
/** Velocidade final (px/ms) que faz do arrasto um flick (#845). */
const FLICK_VELOCITY_PX_PER_MS = 0.5;
/** Janela final do gesto (ms) em que a velocidade é medida. */
const VELOCITY_WINDOW_MS = 100;

type GestureSample = { x: number; t: number };

/**
 * Para onde o carrossel vai quando o gesto solta (#845): 1 passa
 * para a próxima foto, -1 volta para a anterior, 0 fica na atual.
 * Troca quem arrastou pelo menos SWIPE_DISTANCE_RATIO da largura
 * ou fez flick — velocidade final alta na mesma direção do
 * deslocamento, mesmo com arrasto curto. Um gesto nunca passa
 * de uma foto: a decisão devolve no máximo um passo.
 */
export const swipeDirection = (
  offsetX: number,
  velocityX: number,
  width: number,
): 1 | 0 | -1 => {
  const pastDistance = Math.abs(offsetX) >= width * SWIPE_DISTANCE_RATIO;
  const flicked =
    Math.abs(velocityX) >= FLICK_VELOCITY_PX_PER_MS &&
    Math.sign(velocityX) === Math.sign(offsetX);
  if (offsetX < 0 && (pastDistance || flicked)) return 1;
  if (offsetX > 0 && (pastDistance || flicked)) return -1;
  return 0;
};

/**
 * Velocidade média (px/ms) no trecho final do gesto: compara o
 * ponto de soltura com a amostra mais antiga dentro da janela —
 * quem segurou a foto parada antes de soltar chega com
 * velocidade ~0, mesmo que o começo do arrasto tenha sido rápido.
 */
const finalGestureVelocity = (
  samples: GestureSample[],
  endX: number,
  endT: number,
): number => {
  const windowStart = endT - VELOCITY_WINDOW_MS;
  const reference =
    samples.find((sample) => sample.t >= windowStart) ??
    samples[samples.length - 1];
  if (!reference) return 0;
  const elapsed = endT - reference.t;
  return elapsed > 0 ? (endX - reference.x) / elapsed : 0;
};

type PostCarouselProps = {
  post: PostType;
  images: PostImage[];
  isDetail: boolean;
  isEmbedded?: boolean;
  onOpen: () => void;
  /** Selo renderizado dentro da moldura (#737), no canto da foto. */
  badge?: ReactNode;
  /**
   * Palco do post aberto no PC (#1109): a moldura ocupa o palco
   * inteiro e cada foto entra inteira, abraçada pela StageHug —
   * contador, bolinhas (no estilo do feed), setas de contorno e o
   * selo moram sobre a foto. Só o detalhe em duas colunas usa.
   */
  stage?: boolean;
};

/**
 * Carrossel da galeria da publicação (#560): uma foto por vez, com
 * bolinhas de posição, arrasto lateral e toque. Arrastar não abre
 * o post; tocar sem arrastar abre, como hoje. A moldura muda por
 * contexto: no FEED ela é o mesmo quadrado (1:1) do post de foto
 * única (decisão de 2026-12-25) e cada foto segue a regra híbrida
 * da #857 — inteira (contain) sobre o fundo limpo da moldura de
 * 4:5 para cima, cover (recorte no centro) no retrato extremo,
 * com a proporção medida no carregamento de cada foto; no
 * DETALHE: desde a #1014 a moldura acompanha a foto EXIBIDA — a
 * proporção natural dela, ou a do corte dela quando há corte
 * salvo (a foto entra ampliada no retângulo, como na foto única);
 * sem corte, a foto sai inteira (contain) como na #709. No
 * DESKTOP, a moldura do feed abraça a
 * proporção da PRIMEIRA foto quando ela sai inteira (#924, o
 * mesmo desdobramento da foto única) — a moldura é uma só por
 * post, então navegar não muda a altura; no celular a galeria
 * segue no quadrado. O enquadramento do feed salvo pelo autor
 * (foco/escala, #1014) se aplica a cada foto ajustada; foto sem
 * ajuste segue a regra híbrida da #857. Generalização (#1040):
 * quando TODAS as fotos cabem inteiras no quadrado e nenhuma
 * tem ajuste de feed, a moldura abraça a altura da que mais
 * precisa em TODAS as telas. As setas laterais saíram em 2026-12-24
 * (efeito neon rejeitado): navegação é por arrasto e pelas
 * bolinhas, no padrão dos apps de foto. Ao soltar, o arrasto
 * troca de foto com ~25% da largura ou com um flick rápido
 * (#845) — antes o limiar era metade da largura e um arrasto
 * curto sempre voltava.
 */
export const PostCarousel = ({
  post,
  images,
  isDetail,
  isEmbedded,
  onOpen,
  badge,
  stage,
}: PostCarouselProps) => {
  const inStage = Boolean(stage);
  const [index, setIndex] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  // Proporção de cada foto, medida no carregamento dela (#857):
  // no FEED ela decide o encaixe híbrido de cada slide; no
  // DETALHE, a moldura acompanha a foto exibida (#1014) — a
  // proporção natural dela ou a do corte dela. Como na foto
  // única, o feed pede a variante normal (c_limit) — a derivada
  // quadrada chegaria cortada e mediria sempre 1:1.
  const [ratios, setRatios] = useState<Record<string, number>>({});
  const viewportRef = useRef<HTMLDivElement>(null);
  const gestureRef = useRef<{
    pointerId: number;
    startX: number;
    dragged: boolean;
    samples: GestureSample[];
  } | null>(null);
  const suppressClickRef = useRef(false);

  const count = images.length;
  const current = Math.min(index, count - 1);
  const canOpen = !isDetail && post.publicId !== undefined;
  // Abraço do carrossel (#1040): quando TODAS as fotos cabem
  // inteiras no quadrado, a moldura abraça a altura da que mais
  // precisa, em TODAS as telas — é uma moldura só por post,
  // então trocar de foto não muda a altura. Com ajuste de feed
  // em alguma foto (#1014), sem abraço coletivo: a moldura é o
  // quadrado onde o autor enquadrou.
  const hugFrameRatio =
    isDetail || images.some((image) => hasFeedFrame(resolveFeedFrame(image)))
      ? null
      : feedCarouselFrameRatio(images.map((image) => ratios[image.publicId]));
  // Fora do abraço coletivo, o do desktop (#924): abraça a
  // proporção da PRIMEIRA foto quando ela sai inteira. Sem a
  // medida dela (ou com ela no ramo cover/quadrada), null e a
  // moldura fica no quadrado; o estilo aplica esse abraço só
  // acima de 821px. Com ajuste de feed na primeira foto
  // (#1014), sem abraço.
  const firstFrame = resolveFeedFrame(images[0]);
  const feedFrameRatio =
    hugFrameRatio ??
    (isDetail || hasFeedFrame(firstFrame)
      ? null
      : feedDesktopFrameRatio(ratios[images[0].publicId]));
  // Moldura do DETALHE (#1014): acompanha a foto exibida — a
  // proporção do corte dela quando há corte, senão a natural.
  // Sem a medida da foto atual, vale a da primeira (ou o 4/3
  // provisório de antes da primeira medida).
  const currentImage = images[current];
  const currentCrop = isDetail ? detailCropOf(currentImage) : null;
  const currentRatio = ratios[currentImage.publicId];
  const detailFrameRatio = !isDetail
    ? null
    : currentCrop && currentRatio
      ? detailCropAspect(currentCrop, currentRatio)
      : (currentRatio ?? ratios[images[0].publicId] ?? 4 / 3);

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
      samples: [{ x: event.clientX, t: event.timeStamp }],
    };
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    gesture.samples.push({ x: event.clientX, t: event.timeStamp });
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
      const velocity = finalGestureVelocity(
        gesture.samples,
        event.clientX,
        event.timeStamp,
      );
      const direction = swipeDirection(finalOffset, velocity, width);
      if (direction === 1 && current < count - 1) {
        goTo(current + 1);
      } else if (direction === -1 && current > 0) {
        goTo(current - 1);
      }
    }
    setDragOffset(0);
    setIsDragging(false);
  };

  /**
   * O navegador assume o gesto (a rolagem vertical da página,
   * liberada pelo pan-y) e cancela o ponteiro: não é um soltar —
   * a foto não troca, só desfaz o arrasto em andamento (#845).
   */
  const cancelGesture = (event: ReactPointerEvent<HTMLDivElement>) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    gestureRef.current = null;
    if (gesture.dragged) {
      suppressClickRef.current = true;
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

  // Bolinhas do carrossel: sobre a foto, no estilo do feed, em
  // TODOS os lugares — feed, post aberto no celular e palco do
  // PC (#1109). A variante abaixo da foto, da proposta de
  // 2026-12-28 (#1037), foi revertida pelo João em 2026-12-29:
  // aplicada ao palco na #1109 e ao detalhe do celular na #1148,
  // ela não existe mais. Fora do palco, as bolinhas são filhas
  // da moldura (Cover), posicionadas sobre a foto; no palco,
  // moram na StageHug da foto atual.
  const dots = count > 1 && (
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
  );

  // Controles sobre a foto no palco (#1109): contador de posição,
  // bolinhas do feed, selo de visualizações e as setas de contorno
  // nas bordas — tudo dentro da StageHug da foto atual, abraçando
  // a imagem e não o palco.
  const stageOverlays = (
    <>
      {count > 1 && (
        <Carousel.PositionBadge aria-hidden="true">
          {current + 1}/{count}
        </Carousel.PositionBadge>
      )}
      {dots}
      {badge}
      {count > 1 && current > 0 && (
        <Carousel.StageArrow
          type="button"
          $side="left"
          aria-label="Foto anterior"
          onClick={(event) => {
            event.stopPropagation();
            goTo(current - 1);
          }}
          onPointerDown={(event) => event.stopPropagation()}
        >
          <FiChevronLeft aria-hidden="true" size={30} strokeWidth={2.4} />
        </Carousel.StageArrow>
      )}
      {count > 1 && current < count - 1 && (
        <Carousel.StageArrow
          type="button"
          $side="right"
          aria-label="Próxima foto"
          onClick={(event) => {
            event.stopPropagation();
            goTo(current + 1);
          }}
          onPointerDown={(event) => event.stopPropagation()}
        >
          <FiChevronRight aria-hidden="true" size={30} strokeWidth={2.4} />
        </Carousel.StageArrow>
      )}
    </>
  );

  return (
    <>
      <Styled.Cover
        $detail={isDetail}
        $embedded={isEmbedded}
        $gallery
        $stage={inStage}
        $frameRatio={feedFrameRatio ?? undefined}
        $frameAll={hugFrameRatio != null}
        $detailRatio={detailFrameRatio ?? undefined}
        style={
          isDetail && !inStage
            ? { aspectRatio: detailFrameRatio ?? 4 / 3 }
            : undefined
        }
      >
        <Carousel.Viewport
          ref={viewportRef}
          $clickable={canOpen}
          $stage={inStage}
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
          onPointerCancel={cancelGesture}
        >
          <Carousel.Track
            $dragging={isDragging}
            style={{
              transform: `translateX(calc(${-current * 100}% + ${dragOffset}px))`,
            }}
          >
            {images.map((image, slideIndex) => {
              const quality = isDetail ? 'best' : 'good';
              const widths = isDetail
                ? [800, 1200, 1600, 2048, 3200]
                : [480, 800, 1080];
              const src = isDetail
                ? cloudinaryVariant(image.url, 2048, quality)
                : cloudinaryVariant(image.url, 1080, quality);
              const srcSet = imageSrcSet(image.url, widths, quality);
              const sizes = isDetail
                ? '(max-width: 820px) 100vw, 900px'
                : '(max-width: 820px) 100vw, 640px';
              // Ajustes da foto (#1014): no feed, o enquadramento
              // salvo (cover no foco, com zoom) vence a regra
              // híbrida; no detalhe, o corte salvo mostra só o
              // retângulo. Sem ajuste, o slide é exatamente o de hoje.
              const slideFrame = resolveFeedFrame(image);
              const slideAdjusted = !isDetail && hasFeedFrame(slideFrame);
              const slideCrop = isDetail ? detailCropOf(image) : null;
              const handleLoad = (event: SyntheticEvent<HTMLImageElement>) => {
                const img = event.currentTarget;
                if (img.naturalWidth <= 0 || img.naturalHeight <= 0) {
                  return;
                }
                const ratio = img.naturalWidth / img.naturalHeight;
                setRatios((previous) =>
                  previous[image.publicId] === ratio
                    ? previous
                    : { ...previous, [image.publicId]: ratio },
                );
              };
              if (inStage) {
                // Palco (#1109): a foto entra na StageHug e os
                // controles moram na foto atual. Com corte salvo
                // (#1014), a moldura assume a proporção do
                // retângulo e só o corte aparece — antes o palco
                // ignorava o corte (#1020). Sem a medida desta
                // foto, vale a foto inteira até ela carregar.
                const naturalRatio = ratios[image.publicId];
                const stageCrop = slideCrop && naturalRatio ? slideCrop : null;
                const hugRatio = stageCrop
                  ? detailCropAspect(stageCrop, naturalRatio as number)
                  : (naturalRatio ?? ratios[images[0].publicId] ?? 4 / 3);
                return (
                  <Carousel.Slide key={image.publicId}>
                    <Carousel.StageHug
                      style={{ '--stage-ratio': hugRatio } as CSSProperties}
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
                            draggable={false}
                            onLoad={handleLoad}
                          />
                        </Carousel.SlideCropFrame>
                      ) : (
                        <Carousel.SlideImageCover
                          $detail
                          src={src}
                          srcSet={srcSet}
                          sizes={sizes}
                          loading="eager"
                          decoding="async"
                          alt=""
                          draggable={false}
                          onLoad={handleLoad}
                        />
                      )}
                      {slideIndex === current && stageOverlays}
                    </Carousel.StageHug>
                  </Carousel.Slide>
                );
              }
              return (
                <Carousel.Slide key={image.publicId}>
                  {slideCrop ? (
                    <Carousel.SlideCropFrame>
                      <Carousel.SlideCropImage
                        style={detailCropImageStyle(slideCrop)}
                        src={src}
                        srcSet={srcSet}
                        sizes={sizes}
                        loading={isDetail ? 'eager' : 'lazy'}
                        decoding="async"
                        alt=""
                        draggable={false}
                        onLoad={handleLoad}
                      />
                    </Carousel.SlideCropFrame>
                  ) : (
                    <Carousel.SlideImageCover
                      $detail={isDetail}
                      $fit={
                        isDetail
                          ? undefined
                          : slideAdjusted
                            ? 'cover'
                            : feedImageFit(ratios[image.publicId])
                      }
                      style={
                        slideAdjusted ? feedFrameStyle(slideFrame) : undefined
                      }
                      src={src}
                      srcSet={srcSet}
                      sizes={sizes}
                      loading={isDetail ? 'eager' : 'lazy'}
                      decoding="async"
                      alt=""
                      draggable={false}
                      onLoad={handleLoad}
                    />
                  )}
                </Carousel.Slide>
              );
            })}
          </Carousel.Track>
        </Carousel.Viewport>
        {!inStage && dots}
        {!inStage && count > 1 && (
          <Carousel.PositionBadge aria-hidden="true">
            {current + 1}/{count}
          </Carousel.PositionBadge>
        )}
        {!inStage && badge}
      </Styled.Cover>
    </>
  );
};
