import {
  useRef,
  useState,
  type ChangeEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { FiPlus, FiX } from 'react-icons/fi';

import { MAX_POST_IMAGES, type ComposerImage } from './composer-images';
import * as Styled from './gallery-strip-styles';

/** Movimento mínimo (px) para o toque/clique virar arrasto. */
const DRAG_SLOP_PX = 6;
/**
 * Passo entre miniaturas (6.4rem + 0.8rem de gap, na base de
 * 1rem = 10px) quando a medição do DOM não está disponível.
 */
const FALLBACK_STEP_PX = 72;

type DragState = {
  index: number;
  offsetX: number;
  target: number;
  /** Distância entre o começo de duas miniaturas vizinhas (px). */
  step: number;
};

type GalleryStripProps = {
  images: ComposerImage[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  onRemove: (index: number) => void;
  onReorder: (from: number, to: number) => void;
  onAddFiles: (files: FileList) => void;
  /**
   * Só leitura (edição de post, #1020): a faixa serve para ver e
   * selecionar as fotos; remover, reordenar e adicionar somem.
   */
  readOnly?: boolean;
};

/**
 * Faixa de miniaturas da galeria no composer (#560): clicar
 * seleciona a foto da prévia grande; arrastar reordena de verdade —
 * a miniatura segue o dedo/mouse elevada, as vizinhas abrem espaço
 * ao vivo e a ordem só confirma ao soltar. A primeira foto é a capa.
 */
export const GalleryStrip = ({
  images,
  selectedIndex,
  onSelect,
  onRemove,
  onReorder,
  onAddFiles,
  readOnly = false,
}: GalleryStripProps) => {
  const [drag, setDrag] = useState<DragState | null>(null);
  const gestureRef = useRef<{
    pointerId: number;
    index: number;
    startX: number;
    step: number;
    dragged: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

  if (images.length === 0) return null;

  const measureStep = (thumb: HTMLElement) => {
    const wrap = thumb.parentElement;
    const next = wrap?.nextElementSibling as HTMLElement | null;
    if (wrap && next) {
      const measured = next.offsetLeft - wrap.offsetLeft;
      if (measured > 0) return measured;
    }
    const width = thumb.getBoundingClientRect().width;
    return width > 0 ? width : FALLBACK_STEP_PX;
  };

  const handlePointerDown = (
    event: ReactPointerEvent<HTMLButtonElement>,
    index: number,
  ) => {
    if (readOnly) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ponteiro sem captura disponível: o gesto segue pelos eventos.
    }
    gestureRef.current = {
      pointerId: event.pointerId,
      index,
      startX: event.clientX,
      step: measureStep(event.currentTarget),
      dragged: false,
    };
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const offsetX = event.clientX - gesture.startX;
    if (!gesture.dragged && Math.abs(offsetX) <= DRAG_SLOP_PX) return;
    gesture.dragged = true;
    const target =
      gesture.step > 0
        ? Math.min(
            images.length - 1,
            Math.max(0, gesture.index + Math.round(offsetX / gesture.step)),
          )
        : gesture.index;
    setDrag({ index: gesture.index, offsetX, target, step: gesture.step });
  };

  const endGesture = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    gestureRef.current = null;
    if (gesture.dragged) {
      suppressClickRef.current = true;
      if (drag && drag.target !== gesture.index) {
        onReorder(gesture.index, drag.target);
      }
    }
    setDrag(null);
  };

  const handleClickCapture = (event: ReactMouseEvent) => {
    if (!suppressClickRef.current) return;
    suppressClickRef.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  /** Deslocamento ao vivo de cada miniatura enquanto uma é arrastada. */
  const shiftFor = (index: number) => {
    if (!drag || index === drag.index) return undefined;
    if (drag.index < index && index <= drag.target) return -drag.step;
    if (drag.target <= index && index < drag.index) return drag.step;
    return undefined;
  };

  const handleAddChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      onAddFiles(event.target.files);
    }
    event.currentTarget.value = '';
  };

  return (
    <Styled.Strip aria-label="Fotos da publicação">
      {images.map((image, index) => {
        const isDragged = drag?.index === index;
        const shift = shiftFor(index);
        return (
          <Styled.ThumbWrap
            key={image.key}
            $selected={index === selectedIndex}
            style={{
              transform: isDragged
                ? `translateX(${drag.offsetX}px)`
                : shift !== undefined
                  ? `translateX(${shift}px)`
                  : undefined,
              transition:
                drag && !isDragged ? 'transform 180ms ease' : undefined,
              zIndex: isDragged ? 4 : undefined,
            }}
          >
            <Styled.ThumbButton
              type="button"
              $dragging={Boolean(isDragged)}
              aria-label={`Foto ${index + 1} de ${images.length}`}
              aria-pressed={index === selectedIndex}
              onClick={() => onSelect(index)}
              onClickCapture={handleClickCapture}
              onPointerDown={(event) => handlePointerDown(event, index)}
              onPointerMove={handlePointerMove}
              onPointerUp={endGesture}
              onPointerCancel={endGesture}
            >
              <img src={image.url} alt="" draggable={false} />
            </Styled.ThumbButton>
            {index === 0 && <Styled.CoverBadge>Capa</Styled.CoverBadge>}
            {!readOnly && (
              <Styled.ThumbRemove
                type="button"
                aria-label={`Remover foto ${index + 1}`}
                onClick={() => onRemove(index)}
                onPointerDown={(event) => event.stopPropagation()}
              >
                <FiX aria-hidden="true" />
              </Styled.ThumbRemove>
            )}
          </Styled.ThumbWrap>
        );
      })}
      {!readOnly && images.length < MAX_POST_IMAGES && (
        <Styled.AddTile>
          <FiPlus aria-hidden="true" />
          <Styled.AddTileInput
            type="file"
            multiple
            accept="image/jpeg, image/png, image/webp, image/gif"
            aria-label="Adicionar mais fotos"
            onChange={handleAddChange}
          />
        </Styled.AddTile>
      )}
      <Styled.StripCount>
        {images.length} {images.length === 1 ? 'foto' : 'fotos'}
      </Styled.StripCount>
    </Styled.Strip>
  );
};
