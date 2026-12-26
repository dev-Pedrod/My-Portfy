import {
  useEffect,
  useRef,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';

import {
  panCardCrop,
  resolveCardCrop,
  zoomCardCrop,
  type CardCrop,
} from '../../card-crop';
import type { PortfolioItem } from '../../types';

/** Faixa da borda (px) em que o arrasto vira zoom em vez de mover o foco. */
const EDGE_PX = 14;
/** Movimento mínimo (px) para o gesto deixar de ser um clique. */
const CLICK_SLOP_PX = 6;

type Gesture = {
  pointers: Map<number, { x: number; y: number }>;
  startCrop: CardCrop;
  startX: number;
  startY: number;
  mode: 'pan' | 'edge' | 'pinch';
  pinchDistance: number;
  dragged: boolean;
};

const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);

/** Campos de recorte que os gestos leem (card do portfólio, imagem do post). */
export type CropFields = Pick<
  PortfolioItem,
  'imageFocusX' | 'imageFocusY' | 'imageScale'
>;

/**
 * Gestos de ajuste do recorte sobre a imagem do card no editor (#519):
 * arrastar dentro move o foco; arrastar a partir das bordas, scroll do
 * mouse ou pinça ajustam o zoom. Um clique limpo (sem arrasto) segue
 * abrindo o seletor de foto — o clique pós-arrasto é suprimido.
 * Reusado na prévia do composer de publicação (#522), sobre um div.
 */
export const useCardCropGestures = <
  TElement extends HTMLElement = HTMLButtonElement,
>(
  item: CropFields,
  onCrop: (crop: CardCrop) => void,
) => {
  const gestureRef = useRef<Gesture | null>(null);
  const suppressClickRef = useRef(false);
  const elementRef = useRef<TElement | null>(null);
  const itemRef = useRef(item);
  const onCropRef = useRef(onCrop);
  itemRef.current = item;
  onCropRef.current = onCrop;

  // Scroll sobre a imagem ajusta o zoom; listener nativo porque o
  // onWheel do React é passivo e não deixa prevenir o scroll da página.
  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      onCropRef.current(
        zoomCardCrop(
          resolveCardCrop(itemRef.current),
          Math.exp(-event.deltaY / 300),
        ),
      );
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, []);

  const onPointerDown = (event: ReactPointerEvent<TElement>) => {
    const element = event.currentTarget;
    element.setPointerCapture(event.pointerId);
    const gesture = gestureRef.current;
    if (gesture) {
      gesture.pointers.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      });
      if (gesture.pointers.size === 2) {
        const [first, second] = [...gesture.pointers.values()];
        gesture.mode = 'pinch';
        gesture.pinchDistance = distance(first, second);
        gesture.startCrop = resolveCardCrop(itemRef.current);
      }
      return;
    }
    const rect = element.getBoundingClientRect();
    const nearEdge =
      event.clientX - rect.left < EDGE_PX ||
      rect.right - event.clientX < EDGE_PX ||
      event.clientY - rect.top < EDGE_PX ||
      rect.bottom - event.clientY < EDGE_PX;
    gestureRef.current = {
      pointers: new Map([
        [event.pointerId, { x: event.clientX, y: event.clientY }],
      ]),
      startCrop: resolveCardCrop(itemRef.current),
      startX: event.clientX,
      startY: event.clientY,
      mode: nearEdge ? 'edge' : 'pan',
      pinchDistance: 0,
      dragged: false,
    };
  };

  const onPointerMove = (event: ReactPointerEvent<TElement>) => {
    const gesture = gestureRef.current;
    if (!gesture || !gesture.pointers.has(event.pointerId)) return;
    gesture.pointers.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    const rect = event.currentTarget.getBoundingClientRect();
    if (gesture.mode === 'pinch' && gesture.pointers.size === 2) {
      const [first, second] = [...gesture.pointers.values()];
      const current = distance(first, second);
      if (gesture.pinchDistance > 0 && current > 0) {
        gesture.dragged = true;
        onCropRef.current(
          zoomCardCrop(gesture.startCrop, current / gesture.pinchDistance),
        );
      }
      return;
    }
    const deltaX = event.clientX - gesture.startX;
    const deltaY = event.clientY - gesture.startY;
    if (Math.abs(deltaX) > CLICK_SLOP_PX || Math.abs(deltaY) > CLICK_SLOP_PX) {
      gesture.dragged = true;
    }
    if (!gesture.dragged) return;
    if (gesture.mode === 'edge') {
      onCropRef.current(
        zoomCardCrop(gesture.startCrop, Math.exp(-deltaY / 150)),
      );
    } else {
      onCropRef.current(
        panCardCrop(gesture.startCrop, deltaX, deltaY, rect.width, rect.height),
      );
    }
  };

  const endPointer = (event: ReactPointerEvent<TElement>) => {
    const gesture = gestureRef.current;
    if (!gesture) return;
    gesture.pointers.delete(event.pointerId);
    if (gesture.dragged) suppressClickRef.current = true;
    if (gesture.pointers.size === 0) gestureRef.current = null;
  };

  const onClickCapture = (event: ReactMouseEvent<TElement>) => {
    if (!suppressClickRef.current) return;
    suppressClickRef.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  return {
    ref: elementRef,
    onPointerDown,
    onPointerMove,
    onPointerUp: endPointer,
    onPointerCancel: endPointer,
    onClickCapture,
  };
};
